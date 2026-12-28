import { parseCardReference } from '../utils/card-ref.js';
import { normalizeAttachment } from '../trello/normalize.js';
import { cardReferenceSchema } from './schemas.js';

/** @type {import('./types.js').ToolDefinition} */
export const getAttachmentsTool = {
  name: 'get_attachments',
  title: 'Listar anexos de um card',
  description:
    'Lista os anexos de um card do Trello: nome, tipo, URL e data de inclusão. ' +
    'Apenas metadados e links são retornados; os arquivos não são baixados.',
  inputSchema: {
    card: cardReferenceSchema,
  },
  async run(client, { card }) {
    const ref = parseCardReference(card);
    const attachments = (await client.getAttachments(ref.id)).map(normalizeAttachment);

    return {
      cardId: ref.id,
      count: attachments.length,
      attachments,
    };
  },
};
