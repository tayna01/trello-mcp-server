import { z } from 'zod';
import { normalizeSearchCard } from '../trello/normalize.js';
import { limitSchema } from './schemas.js';

/** @type {import('./types.js').ToolDefinition} */
export const searchCardsTool = {
  name: 'search_cards',
  title: 'Pesquisar cards',
  description:
    'Pesquisa cards acessíveis pela conta autenticada por título ou termo (busca do Trello). ' +
    'Retorna ID, título, URL, quadro e lista de cada resultado.',
  inputSchema: {
    query: z.string().trim().min(1).max(200).describe('Termo ou título a pesquisar'),
    limit: limitSchema(100, 10),
  },
  async run(client, { query, limit }) {
    const cards = (await client.searchCards({ query, limit })).map(normalizeSearchCard);
    return {
      query,
      count: cards.length,
      cards,
    };
  },
};
