import { ErrorCode, TrelloError } from './errors.js';

const OBJECT_ID_PATTERN = /^[a-f0-9]{24}$/i;
const SHORT_LINK_PATTERN = /^[A-Za-z0-9]{8}$/;

/**
 * @typedef {{ id: string, source: 'id' | 'shortLink' }} CardReference
 */

/**
 * Aceita uma URL do Trello (https://trello.com/c/<shortLink>/...), um shortLink
 * de 8 caracteres ou um ID de 24 caracteres e devolve o identificador a usar na API.
 * @param {string} input
 * @returns {CardReference}
 * @throws {TrelloError} INVALID_REFERENCE se o formato não for reconhecido
 */
export function parseCardReference(input) {
  const value = typeof input === 'string' ? input.trim() : '';

  if (!value) {
    throw new TrelloError(ErrorCode.INVALID_REFERENCE, 'Informe a URL ou o ID do card.');
  }

  if (OBJECT_ID_PATTERN.test(value)) {
    return { id: value.toLowerCase(), source: 'id' };
  }

  if (SHORT_LINK_PATTERN.test(value)) {
    return { id: value, source: 'shortLink' };
  }

  let url;
  try {
    url = new URL(value);
  } catch {
    throw new TrelloError(
      ErrorCode.INVALID_REFERENCE,
      'Formato não reconhecido. Use a URL do card, um shortLink de 8 caracteres ou um ID de 24 caracteres.',
    );
  }

  const isTrelloHost = url.hostname === 'trello.com' || url.hostname.endsWith('.trello.com');
  if (!['http:', 'https:'].includes(url.protocol) || !isTrelloHost) {
    throw new TrelloError(ErrorCode.INVALID_REFERENCE, 'A URL precisa pertencer ao domínio trello.com.');
  }

  const segments = url.pathname.split('/').filter(Boolean);

  const cIndex = segments.indexOf('c');
  if (cIndex >= 0 && SHORT_LINK_PATTERN.test(segments[cIndex + 1] ?? '')) {
    return { id: segments[cIndex + 1], source: 'shortLink' };
  }

  const objectId = segments.find((segment) => OBJECT_ID_PATTERN.test(segment));
  if (objectId) {
    return { id: objectId.toLowerCase(), source: 'id' };
  }

  throw new TrelloError(ErrorCode.INVALID_REFERENCE, 'Não foi possível identificar o card nesta URL.');
}
