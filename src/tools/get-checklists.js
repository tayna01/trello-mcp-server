import { parseCardReference } from '../utils/card-ref.js';
import { normalizeChecklist } from '../trello/normalize.js';
import { cardReferenceSchema } from './schemas.js';

/** @type {import('./types.js').ToolDefinition} */
export const getChecklistsTool = {
  name: 'get_checklists',
  title: 'Listar checklists de um card',
  description:
    'Lista as checklists de um card do Trello com cada item, seu estado de conclusão e a lista dos itens pendentes.',
  inputSchema: {
    card: cardReferenceSchema,
  },
  async run(client, { card }) {
    const ref = parseCardReference(card);
    const checklists = await client.getChecklists(ref.id);
    const normalized = checklists.map(normalizeChecklist);

    return {
      cardId: ref.id,
      checklistCount: normalized.length,
      totalItems: normalized.reduce((sum, c) => sum + c.totalItems, 0),
      pendingItems: normalized.reduce((sum, c) => sum + c.pendingItems.length, 0),
      checklists: normalized,
    };
  },
};
