import { parseCardReference } from '../utils/card-ref.js';
import { normalizeComment } from '../trello/normalize.js';
import { cardReferenceSchema, limitSchema } from './schemas.js';
import { z } from 'zod';

/** @type {import('./types.js').ToolDefinition} */
export const getCommentsTool = {
  name: 'get_comments',
  title: 'Listar comentários de um card',
  description:
    'Lista os comentários de um card do Trello, com autor e data, do mais recente para o mais antigo. ' +
    'Para ver mais comentários, use o campo next_before retornado como parâmetro "before".',
  inputSchema: {
    card: cardReferenceSchema,
    limit: limitSchema(100, 50),
    before: z
      .string()
      .regex(/^[A-Za-z0-9]{8,24}$/)
      .optional()
      .describe('ID da ação a partir da qual buscar comentários mais antigos (paginação)'),
  },
  async run(client, { card, limit, before }) {
    const ref = parseCardReference(card);
    const actions = await client.getComments(ref.id, { limit, before });
    const comments = actions.map(normalizeComment);

    return {
      cardId: ref.id,
      count: comments.length,
      comments,
      next_before: comments.length === limit ? comments[comments.length - 1].id : null,
    };
  },
};
