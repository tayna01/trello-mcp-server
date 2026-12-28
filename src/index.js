#!/usr/bin/env node
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { loadConfig } from './config.js';
import { TrelloClient } from './trello/client.js';
import { createServer } from './server.js';
import { describeError } from './utils/errors.js';
import { log, registerSecrets } from './utils/logger.js';

/**
 * Ponto de entrada STDIO. stdout é exclusivo do protocolo MCP; logs vão para stderr.
 */
async function main() {
  const config = loadConfig();
  registerSecrets([config.apiKey, config.token]);

  const client = new TrelloClient({ apiKey: config.apiKey, token: config.token });
  const server = createServer({ client });

  await server.connect(new StdioServerTransport());
  log.info(`Servidor iniciado (somente leitura). Credenciais carregadas de: ${config.envSource ?? 'variáveis de ambiente'}`);
}

main().catch((err) => {
  log.error(describeError(err).message);
  process.exit(1);
});
