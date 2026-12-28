/**
 * Testa as ferramentas diretamente contra a API real do Trello.
 * Imprime apenas resumos (contagens, campos presentes), nunca credenciais.
 * Também confirma que todas as requisições foram GET.
 * Uso: npm run test:tools
 */
import { loadConfig } from '../src/config.js';
import { TrelloClient } from '../src/trello/client.js';
import { TOOLS } from '../src/tools/index.js';
import { describeError, ErrorCode } from '../src/utils/errors.js';
import { registerSecrets } from '../src/utils/logger.js';

const toolByName = Object.fromEntries(TOOLS.map((t) => [t.name, t]));
const results = [];

function record(name, ok, detail) {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
}

/** Executa uma ferramenta e espera sucesso ou um código de erro específico. */
async function expectOk(name, run) {
  try {
    const data = await run();
    return { ok: true, data };
  } catch (err) {
    const info = describeError(err);
    record(name, false, `erro ${info.code}: ${info.message}`);
    return { ok: false };
  }
}

async function expectError(name, run, expectedCode) {
  try {
    await run();
    record(name, false, 'esperava erro, mas a chamada teve sucesso');
  } catch (err) {
    const info = describeError(err);
    record(name, info.code === expectedCode, `código retornado: ${info.code} (esperado: ${expectedCode})`);
  }
}

async function main() {
  const config = loadConfig();
  registerSecrets([config.apiKey, config.token]);

  /** @type {string[]} */
  const methodsUsed = [];
  const spyFetch = (url, init) => {
    methodsUsed.push(init?.method ?? 'GET');
    return fetch(url, init);
  };
  const client = new TrelloClient({ apiKey: config.apiKey, token: config.token, fetchImpl: spyFetch });

  // 1) Localizar um card aberto da conta para os testes positivos.
  const found = await expectOk('localizar card de teste', () => client.listMyCards(5));
  const sample = found.ok ? found.data.find((c) => c?.id) : undefined;
  if (!sample) {
    console.log('AVISO: nenhum card aberto encontrado na conta; testes positivos de card não foram executados.');
    process.exitCode = 1;
  } else {
    const cardUrl = sample.shortUrl ?? `https://trello.com/c/${sample.shortLink}`;
    console.log(`Card de teste localizado (ID ${sample.id.slice(0, 4)}…). Usando a URL para as consultas.`);

    // 2) get_card — via URL
    const card = await expectOk('get_card', () => toolByName.get_card.run(client, { card: cardUrl }));
    if (card.ok) {
      const c = card.data;
      record(
        'get_card: campos essenciais',
        Boolean(c.id && c.title !== undefined && c.url && c.board?.id !== undefined && c.list?.id !== undefined && c.dates),
        `título=${c.title ? 'sim' : 'vazio'}, quadro=${c.board.name ? 'sim' : 'sem nome'}, lista=${c.list.name ? 'sim' : 'sem nome'}, etiquetas=${c.labels.length}, responsáveis=${c.members.length}`,
      );
    }

    // Procura cards com comentários e com checklists, para exercitar esses parsers com dados reais.
    const recent = await expectOk('listar cards recentes', () => client.listMyCards(20));
    let commentCardUrl = cardUrl;
    let checklistCardUrl = cardUrl;
    if (recent.ok) {
      for (const c of recent.data) {
        const url = c.shortUrl ?? `https://trello.com/c/${c.shortLink}`;
        const detail = await expectOk(`inspecionar card`, () => toolByName.get_card.run(client, { card: url }));
        if (!detail.ok) continue;
        if (detail.data.counts.comments > 0 && commentCardUrl === cardUrl) commentCardUrl = url;
        if (detail.data.counts.checklistItems > 0 && checklistCardUrl === cardUrl) checklistCardUrl = url;
        if (commentCardUrl !== cardUrl && checklistCardUrl !== cardUrl) break;
      }
    }

    // 3) get_comments
    const comments = await expectOk('get_comments', () => toolByName.get_comments.run(client, { card: commentCardUrl, limit: 50 }));
    if (comments.ok) {
      const withAuthor = comments.data.comments.filter((c) => c.author.fullName || c.author.username).length;
      const withDate = comments.data.comments.filter((c) => c.date).length;
      record('get_comments', true, `comentários=${comments.data.count}, com autor=${withAuthor}, com data=${withDate}`);
    }

    // 4) get_checklists
    const checklists = await expectOk('get_checklists', () => toolByName.get_checklists.run(client, { card: checklistCardUrl }));
    if (checklists.ok) {
      record('get_checklists', true, `checklists=${checklists.data.checklistCount}, itens=${checklists.data.totalItems}, pendentes=${checklists.data.pendingItems}`);
    }

    // 5) get_attachments (somente metadados; nada é baixado)
    const attachments = await expectOk('get_attachments', () => toolByName.get_attachments.run(client, { card: cardUrl }));
    if (attachments.ok) {
      const withLink = attachments.data.attachments.filter((a) => a.url).length;
      record('get_attachments', true, `anexos=${attachments.data.count}, com URL=${withLink}`);
    }

    // 6) search_cards — usa a primeira palavra significativa do título
    const term = (sample.name ?? '').split(/\s+/).find((w) => w.length >= 4);
    if (term) {
      const search = await expectOk('search_cards', () => toolByName.search_cards.run(client, { query: term, limit: 5 }));
      if (search.ok) {
        record('search_cards', true, `termo de busca de comprimento ${term.length}, resultados=${search.data.count}`);
      }
    } else {
      console.log('SKIP  search_cards — título do card de teste sem termo com 4+ letras');
    }

    // 7) get_related_cards
    const related = await expectOk('get_related_cards', () => toolByName.get_related_cards.run(client, { card: cardUrl, limit: 5 }));
    if (related.ok) {
      record('get_related_cards', true, `termos usados=${related.data.keywordsUsed.length}, candidatos avaliados=${related.data.candidatesEvaluated}, sugestões=${related.data.count}`);
    }
  }

  // 8) Erros esperados (não dependem do card de teste)
  await expectError('erro: referência em formato inválido', () => toolByName.get_card.run(client, { card: 'abc' }), ErrorCode.INVALID_REFERENCE);
  await expectError('erro: URL de outro domínio', () => toolByName.get_card.run(client, { card: 'https://example.com/c/abcdefgh' }), ErrorCode.INVALID_REFERENCE);
  await expectError('erro: ID de 24 caracteres inexistente', () => toolByName.get_card.run(client, { card: '000000000000000000000000' }), ErrorCode.NOT_FOUND);

  // 9) Garantia de somente leitura
  const onlyGet = methodsUsed.length > 0 && methodsUsed.every((m) => m === 'GET');
  record('somente GET', onlyGet, `${methodsUsed.length} requisições, métodos: ${[...new Set(methodsUsed)].join(', ') || 'nenhum'}`);

  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} verificações passaram.`);
  if (failed > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error(`FALHA: ${describeError(err).message}`);
  process.exit(1);
});
