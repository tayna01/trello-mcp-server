/**
 * Converte respostas brutas da API do Trello em objetos estáveis e enxutos
 * para as ferramentas MCP. Nenhum campo de credencial é produzido aqui.
 */

/**
 * O Trello codifica a data de criação nos 4 primeiros bytes do ID do objeto.
 * @param {string} id
 * @returns {string | null} ISO 8601
 */
export function creationDateFromId(id) {
  if (typeof id !== 'string' || !/^[a-f0-9]{24}$/i.test(id)) return null;
  return new Date(parseInt(id.slice(0, 8), 16) * 1000).toISOString();
}

/** @param {unknown} value @returns {string | null} */
function toIsoOrNull(value) {
  if (!value) return null;
  const date = new Date(/** @type {string} */ (value));
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** @param {any} raw */
export function normalizeCard(raw) {
  const badges = raw.badges ?? {};
  return {
    id: raw.id,
    shortLink: raw.shortLink,
    idShort: raw.idShort,
    title: raw.name,
    description: raw.desc ?? '',
    url: raw.url,
    shortUrl: raw.shortUrl,
    closed: Boolean(raw.closed),
    subscribed: raw.subscribed ?? null,
    board: {
      id: raw.idBoard,
      name: raw.board?.name ?? null,
      url: raw.board?.url ?? null,
      closed: raw.board?.closed ?? null,
    },
    list: {
      id: raw.idList,
      name: raw.list?.name ?? null,
    },
    labels: (raw.labels ?? []).map((label) => ({
      name: label.name || '(sem nome)',
      color: label.color ?? null,
    })),
    members: (raw.members ?? []).map((member) => ({
      fullName: member.fullName ?? null,
      username: member.username ?? null,
    })),
    dates: {
      created: creationDateFromId(raw.id),
      start: toIsoOrNull(raw.start),
      due: toIsoOrNull(raw.due),
      dueComplete: Boolean(raw.dueComplete),
      lastActivity: toIsoOrNull(raw.dateLastActivity),
    },
    counts: {
      comments: badges.comments ?? null,
      attachments: badges.attachments ?? null,
      checklistItems: badges.checkItems ?? null,
      checklistItemsCompleted: badges.checkItemsChecked ?? null,
    },
    position: raw.pos ?? null,
  };
}

/** @param {any} action */
export function normalizeComment(action) {
  return {
    id: action.id,
    date: toIsoOrNull(action.date),
    author: {
      fullName: action.memberCreator?.fullName ?? null,
      username: action.memberCreator?.username ?? null,
    },
    text: action.data?.text ?? '',
  };
}

/** @param {any} checklist */
export function normalizeChecklist(checklist) {
  const items = (checklist.checkItems ?? [])
    .slice()
    .sort((a, b) => (a.pos ?? 0) - (b.pos ?? 0))
    .map((item) => ({
      id: item.id,
      name: item.name,
      state: item.state,
      complete: item.state === 'complete',
      due: toIsoOrNull(item.due),
    }));

  const pending = items.filter((item) => !item.complete);
  return {
    id: checklist.id,
    name: checklist.name,
    totalItems: items.length,
    completedItems: items.length - pending.length,
    pendingItems: pending.map((item) => item.name),
    items,
  };
}

/** @param {any} attachment */
export function normalizeAttachment(attachment) {
  return {
    id: attachment.id,
    name: attachment.name,
    mimeType: attachment.mimeType ?? null,
    bytes: attachment.bytes ?? null,
    uploadedToTrello: Boolean(attachment.isUpload),
    url: attachment.url,
    addedAt: toIsoOrNull(attachment.date),
    note: 'Somente metadados. O arquivo não foi baixado.',
  };
}

/** @param {any} card */
export function normalizeSearchCard(card) {
  return {
    id: card.id,
    title: card.name,
    url: card.url,
    shortUrl: card.shortUrl,
    closed: Boolean(card.closed),
    boardId: card.idBoard,
    listId: card.idList,
    due: toIsoOrNull(card.due),
    lastActivity: toIsoOrNull(card.dateLastActivity),
  };
}
