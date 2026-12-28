/**
 * Sobe o servidor como o Claude Code faz (processo filho, STDIO) e valida o protocolo MCP:
 * handshake, lista de ferramentas, anotações somente leitura e uma chamada real.
 * Roda a partir de um diretório diferente do projeto, para provar que funciona globalmente.
 * Uso: npm run test:mcp
 */
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EXPECTED_TOOLS = [
  'get_card',
  'get_comments',
  'get_checklists',
  'get_attachments',
  'search_cards',
  'get_related_cards',
];

let failures = 0;
function check(label, ok, detail = '') {
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ` — ${detail}` : ''}`);
}

async function main() {
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [path.join(PROJECT_ROOT, 'src', 'index.js')],
    cwd: os.tmpdir(),
    stderr: 'pipe',
  });

  const client = new Client({ name: 'protocol-check', version: '1.0.0' });
  await client.connect(transport);
  check('handshake MCP (initialize)', true);

  const { tools } = await client.listTools();
  const names = tools.map((t) => t.name).sort();
  const expected = [...EXPECTED_TOOLS].sort();
  check(
    'lista de ferramentas',
    JSON.stringify(names) === JSON.stringify(expected),
    `${names.length} ferramentas: ${names.join(', ')}`,
  );

  const allReadOnly = tools.every((t) => t.annotations?.readOnlyHint === true);
  check('todas marcadas como somente leitura', allReadOnly);

  // Parâmetro inválido deve ser recusado sem derrubar o servidor.
  const invalid = await client.callTool({ name: 'get_card', arguments: { card: 'abc' } });
  const invalidText = invalid.content?.[0]?.text ?? '';
  check(
    'referência inválida retorna erro estruturado',
    invalid.isError === true && invalidText.includes('INVALID_REFERENCE'),
    invalidText.slice(0, 120),
  );

  // Parâmetro fora do schema (limit acima do máximo) deve ser recusado pelo Zod.
  try {
    const bad = await client.callTool({ name: 'search_cards', arguments: { query: 'teste', limit: 9999 } });
    check('limite acima do máximo é recusado', bad.isError === true, (bad.content?.[0]?.text ?? '').slice(0, 120));
  } catch (err) {
    check('limite acima do máximo é recusado', true, `erro de validação: ${String(err.message).slice(0, 100)}`);
  }

  // Chamada real, se houver um card acessível.
  const search = await client.callTool({ name: 'search_cards', arguments: { query: 'a', limit: 1 } });
  check('chamada real search_cards via MCP', search.isError !== true, search.isError ? 'retornou erro' : 'resposta recebida');

  await client.close();
  console.log(failures === 0 ? '\nProtocolo MCP OK.' : `\n${failures} verificação(ões) falharam.`);
  if (failures > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error(`FALHA: ${err.message}`);
  process.exit(1);
});
