/**
 * Utilitários de texto para a sugestão de cards relacionados.
 * Sem dependências externas: normalização de acentos, tokenização e stopwords (PT/EN).
 */

const STOPWORDS = new Set([
  // português
  'para', 'com', 'sem', 'que', 'uma', 'uns', 'umas', 'dos', 'das', 'nos', 'nas', 'por', 'pelo', 'pela',
  'como', 'mais', 'menos', 'mas', 'ser', 'sao', 'foi', 'ele', 'ela', 'isso', 'isto', 'este', 'esta',
  'esse', 'essa', 'aqui', 'onde', 'quando', 'sobre', 'entre', 'ainda', 'todo', 'toda', 'todos', 'todas',
  'muito', 'pode', 'deve', 'fazer', 'feito', 'ter', 'tem', 'seu', 'sua', 'seus', 'suas', 'nao', 'sim',
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'are', 'was', 'were', 'have', 'has', 'not', 'but',
  'you', 'your', 'our', 'their', 'into', 'about', 'when', 'where', 'what', 'which', 'will', 'can', 'all',
  // termos genéricos de Trello/cards
  'card', 'cards', 'lista', 'list', 'quadro', 'board', 'descricao', 'description', 'checklist', 'item',
  'itens', 'anexo', 'anexos', 'comentario', 'comentarios', 'etiqueta', 'etiquetas', 'data', 'datas',
]);

/** @param {string} text @returns {string} */
export function normalizeText(text) {
  return String(text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/**
 * Termos significativos de um texto (sem acentos, sem stopwords, mínimo de 3 caracteres).
 * @param {string} text
 * @returns {string[]} termos únicos
 */
export function tokenize(text) {
  const tokens = normalizeText(text)
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3 && !STOPWORDS.has(t) && !/^\d+$/.test(t));
  return [...new Set(tokens)];
}

/**
 * Pondera os termos do título (peso maior) e da descrição.
 * @param {string} title
 * @param {string} description
 * @param {number} [max]
 * @returns {string[]} termos mais relevantes, do mais para o menos relevante
 */
export function extractKeywords(title, description, max = 6) {
  const weights = new Map();
  for (const term of tokenize(title)) {
    weights.set(term, (weights.get(term) ?? 0) + 3);
  }
  for (const term of tokenize(description)) {
    weights.set(term, (weights.get(term) ?? 0) + 1);
  }
  return [...weights.entries()]
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
    .slice(0, max)
    .map(([term]) => term);
}
