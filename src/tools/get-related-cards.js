import { parseCardReference } from '../utils/card-ref.js';
import { extractKeywords, tokenize } from '../utils/text.js';
import { cardReferenceSchema, limitSchema } from './schemas.js';

const DISCLAIMER =
  'Sugestões baseadas em termos em comum no título e na descrição, etiquetas, responsáveis e lista. ' +
  'Isso indica similaridade, não uma relação comprovada: confira manualmente antes de afirmar qualquer vínculo.';

/**
 * Pontuação de similaridade. Só entra quem tem evidência textual ou de etiqueta:
 * estar na mesma lista ou ter os mesmos responsáveis, sozinho, não basta.
 * @typedef {{ score: number, reasons: string[], similarity: 'alta' | 'média' | 'baixa' }} Scored
 */

/**
 * @param {any} candidate
 * @param {{ keywords: string[], sourceListId: string | undefined, sourceLabels: Set<string>, sourceMembers: Set<string> }} ctx
 * @returns {Scored | null}
 */
function scoreCandidate(candidate, ctx) {
  const titleTerms = new Set(tokenize(candidate.name ?? ''));
  const descTerms = new Set(tokenize(candidate.desc ?? ''));

  const titleHits = ctx.keywords.filter((k) => titleTerms.has(k));
  const descHits = ctx.keywords.filter((k) => !titleTerms.has(k) && descTerms.has(k));
  const labelHits = (candidate.labels ?? [])
    .map((label) => label.name)
    .filter((name) => name && ctx.sourceLabels.has(name));
  const memberHits = (candidate.idMembers ?? []).filter((m) => ctx.sourceMembers.has(m));
  const sameList = Boolean(ctx.sourceListId) && candidate.idList === ctx.sourceListId;

  if (titleHits.length + descHits.length + labelHits.length === 0) {
    return null;
  }

  const score =
    titleHits.length * 3 + descHits.length + labelHits.length * 2 + memberHits.length + (sameList ? 1 : 0);

  const reasons = [];
  if (titleHits.length) reasons.push(`Termos do título em comum: ${titleHits.join(', ')}`);
  if (descHits.length) reasons.push(`Termos da descrição em comum: ${descHits.join(', ')}`);
  if (labelHits.length) reasons.push(`Etiquetas em comum: ${[...new Set(labelHits)].join(', ')}`);
  if (memberHits.length) reasons.push(`Responsáveis em comum: ${memberHits.length}`);
  if (sameList) reasons.push('Mesma lista');

  const similarity = score >= 6 ? 'alta' : score >= 3 ? 'média' : 'baixa';
  return { score, reasons, similarity };
}

/** @type {import('./types.js').ToolDefinition} */
export const getRelatedCardsTool = {
  name: 'get_related_cards',
  title: 'Sugerir cards relacionados',
  description:
    'Sugere cards que podem estar relacionados a um card de origem, comparando termos do título e da descrição, ' +
    'etiquetas, responsáveis e lista. São apenas sugestões de similaridade: a relação não é comprovada pela API.',
  inputSchema: {
    card: cardReferenceSchema,
    limit: limitSchema(20, 5),
  },
  async run(client, { card, limit }) {
    const ref = parseCardReference(card);
    const source = await client.getCard(ref.id);
    const keywords = extractKeywords(source.name ?? '', source.desc ?? '', 6);

    const sourceLabels = new Set((source.labels ?? []).map((l) => l.name).filter(Boolean));
    const sourceMembers = new Set(source.idMembers ?? []);

    // Consultas: todos os termos principais juntos e os dois primeiros isoladamente.
    const queries = [...new Set([keywords.slice(0, 4).join(' '), ...keywords.slice(0, 2)])].filter(Boolean);

    const [searchResults, listCards] = await Promise.all([
      Promise.all(queries.map((query) => client.searchCards({ query, limit: 30 }))),
      source.idList ? client.getListCards(source.idList) : Promise.resolve([]),
    ]);

    /** @type {Map<string, any>} */
    const pool = new Map();
    for (const card of [...searchResults.flat(), ...listCards]) {
      if (card?.id && card.id !== source.id && !pool.has(card.id)) {
        pool.set(card.id, card);
      }
    }

    const ctx = { keywords, sourceListId: source.idList, sourceLabels, sourceMembers };
    const suggestions = [];
    for (const candidate of pool.values()) {
      const scored = scoreCandidate(candidate, ctx);
      if (scored) {
        suggestions.push({
          id: candidate.id,
          title: candidate.name,
          url: candidate.url,
          closed: Boolean(candidate.closed),
          ...scored,
        });
      }
    }

    suggestions.sort((a, b) => b.score - a.score || String(a.title).localeCompare(String(b.title)));
    const top = suggestions.slice(0, limit);

    return {
      source: { id: source.id, title: source.name, url: source.url, listId: source.idList, boardId: source.idBoard },
      disclaimer: DISCLAIMER,
      keywordsUsed: keywords,
      candidatesEvaluated: pool.size,
      count: top.length,
      suggestions: top,
    };
  },
};
