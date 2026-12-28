import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { TOOLS } from './tools/index.js';
import { describeError } from './utils/errors.js';
import { log } from './utils/logger.js';

const SERVER_INSTRUCTIONS =
  'Servidor somente leitura para o Trello. Aceita URL, shortLink ou ID de card. ' +
  'Não cria, altera, move nem exclui nada. Os resultados de get_related_cards são sugestões, não relações comprovadas.';

/**
 * Monta o servidor MCP registrando as ferramentas do projeto.
 * @param {{ client: import('./trello/client.js').TrelloClient }} deps
 */
export function createServer({ client }) {
  const server = new McpServer(
    { name: 'trello-readonly', version: '1.0.0' },
    { instructions: SERVER_INSTRUCTIONS },
  );

  for (const tool of TOOLS) {
    server.registerTool(
      tool.name,
      {
        title: tool.title,
        description: tool.description,
        inputSchema: tool.inputSchema,
        annotations: {
          readOnlyHint: true,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: true,
        },
      },
      async (args) => runTool(tool, client, args),
    );
  }

  return server;
}

/**
 * Executa uma ferramenta e converte o resultado ou o erro em resposta MCP.
 * Erros são devolvidos com isError: true, sem stack trace nem credenciais.
 */
async function runTool(tool, client, args) {
  try {
    const data = await tool.run(client, args);
    return {
      content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
    };
  } catch (err) {
    const info = describeError(err);
    if (info.code === 'INTERNAL') {
      log.error(`Falha inesperada em ${tool.name}: ${err?.name ?? 'Error'}`);
    }
    const retry = info.retryAfterSeconds !== undefined ? ` Tente novamente em ~${info.retryAfterSeconds}s.` : '';
    return {
      isError: true,
      content: [{ type: 'text', text: `Erro (${info.code}): ${info.message}${retry}` }],
    };
  }
}
