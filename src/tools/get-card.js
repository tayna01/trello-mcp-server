import { parseCardReference } from '../utils/card-ref.js';
import { normalizeCard } from '../trello/normalize.js';
import { cardReferenceSchema } from './schemas.js';

/** @type {import('./types.js').ToolDefinition} */
export const getCardTool = {
  name: 'get_card',
  title: 'Consultar card do Trello',
  description:
    'Retorna os detalhes de um card do Trello (somente leitura): título, descrição, URL, lista e quadro, ' +
    'etiquetas, responsáveis, datas (criação, início, vencimento, última atualização) e contadores. ' +
    'Aceita a URL do card, o shortLink ou o ID.',
  inputSchema: {
    card: cardReferenceSchema,
  },
  async run(client, { card }) {
    const ref = parseCardReference(card);
    const raw = await client.getCard(ref.id);
    return normalizeCard(raw);
  },
};
