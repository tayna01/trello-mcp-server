/**
 * Teste de conexão com o Trello. Não imprime chave, token nem URLs com credenciais.
 * Uso: npm run test:connection
 */
import { loadConfig } from '../src/config.js';
import { TrelloClient } from '../src/trello/client.js';
import { describeError } from '../src/utils/errors.js';
import { registerSecrets } from '../src/utils/logger.js';

async function main() {
  let config;
  try {
    config = loadConfig();
  } catch (err) {
    console.error(`FALHA: ${describeError(err).message}`);
    process.exit(1);
  }
  registerSecrets([config.apiKey, config.token]);

  console.log(`Arquivo de credenciais: ${config.envSource ?? 'variáveis de ambiente'}`);
  console.log('TRELLO_API_KEY: definida');
  console.log('TRELLO_TOKEN: definido');

  const client = new TrelloClient({ apiKey: config.apiKey, token: config.token });

  try {
    await client.getMe();
    console.log('Autenticação: OK');

    const boards = await client.listOpenBoards(100);
    console.log(`Quadros abertos acessíveis: ${boards.length}`);
    console.log('RESULTADO: conexão com o Trello funcionando.');
  } catch (err) {
    const info = describeError(err);
    console.error(`FALHA [${info.code}]: ${info.message}`);
    process.exit(1);
  }
}

main();
