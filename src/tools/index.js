import { getCardTool } from './get-card.js';
import { getCommentsTool } from './get-comments.js';
import { getChecklistsTool } from './get-checklists.js';
import { getAttachmentsTool } from './get-attachments.js';
import { searchCardsTool } from './search-cards.js';
import { getRelatedCardsTool } from './get-related-cards.js';

/** Todas as ferramentas do servidor. Todas são somente leitura. */
export const TOOLS = [
  getCardTool,
  getCommentsTool,
  getChecklistsTool,
  getAttachmentsTool,
  searchCardsTool,
  getRelatedCardsTool,
];
