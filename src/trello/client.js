import { ErrorCode, TrelloError } from '../utils/errors.js';

const BASE_URL = 'https://api.trello.com/1';
const DEFAULT_TIMEOUT_MS = 15_000;
/** Espera máxima aceita para repetir automaticamente uma requisição limitada (429). */
const MAX_AUTO_RETRY_WAIT_SECONDS = 5;
/** IDs e shortLinks do Trello são alfanuméricos; qualquer outra coisa é rejeitada antes de montar a URL. */
const TRELLO_ID_PATTERN = /^[A-Za-z0-9]{8,24}$/;

export const CARD_FIELDS = [
  'name', 'desc', 'url', 'shortUrl', 'shortLink', 'idShort', 'closed', 'due', 'dueComplete',
  'start', 'dateLastActivity', 'labels', 'idMembers', 'idList', 'idBoard', 'pos', 'subscribed', 'badges',
].join(',');

/**
 * Cliente mínimo da API REST do Trello.
 * SOMENTE LEITURA: todas as requisições usam o método GET (ver `#send`).
 * As credenciais são enviadas no cabeçalho Authorization, não na URL, para
 * que nunca apareçam em mensagens de erro ou logs.
 */
export class TrelloClient {
  #apiKey;
  #token;
  #timeoutMs;
  #fetch;

  /**
   * @param {{ apiKey: string, token: string, timeoutMs?: number, fetchImpl?: typeof fetch }} options
   */
  constructor({ apiKey, token, timeoutMs = DEFAULT_TIMEOUT_MS, fetchImpl = globalThis.fetch }) {
    if (!apiKey || !token) {
      throw new TrelloError(ErrorCode.CONFIG, 'Credenciais do Trello ausentes.');
    }
    this.#apiKey = apiKey;
    this.#token = token;
    this.#timeoutMs = timeoutMs;
    this.#fetch = fetchImpl;
  }

  /** Identifica o usuário autenticado (teste de autenticação). */
  getMe() {
    return this.#get('/members/me', { fields: 'id,username' });
  }

  /** @param {number} [limit] */
  listOpenBoards(limit = 100) {
    return this.#get('/members/me/boards', { filter: 'open', fields: 'id', limit });
  }

  /** @param {number} [limit] cards abertos da conta autenticada */
  listMyCards(limit = 10) {
    return this.#get('/members/me/cards', {
      filter: 'open',
      fields: 'id,name,shortLink,shortUrl',
      limit,
    });
  }

  /** @param {string} cardId ID ou shortLink */
  getCard(cardId) {
    assertValidId(cardId);
    return this.#get(`/cards/${cardId}`, {
      fields: CARD_FIELDS,
      board: true,
      board_fields: 'name,url,closed',
      list: true,
      list_fields: 'name',
      members: true,
      member_fields: 'fullName,username',
    });
  }

  /**
   * Comentários do card (ações do tipo commentCard).
   * @param {string} cardId
   * @param {{ limit?: number, before?: string }} [options]
   */
  getComments(cardId, { limit = 50, before } = {}) {
    assertValidId(cardId);
    return this.#get(`/cards/${cardId}/actions`, {
      filter: 'commentCard',
      fields: 'id,date,data',
      memberCreator: true,
      memberCreator_fields: 'fullName,username',
      limit,
      before,
    });
  }

  /** @param {string} cardId */
  getChecklists(cardId) {
    assertValidId(cardId);
    return this.#get(`/cards/${cardId}/checklists`, {
      fields: 'id,name,pos',
      checkItems: 'all',
      checkItem_fields: 'name,state,pos,due',
    });
  }

  /** @param {string} cardId */
  getAttachments(cardId) {
    assertValidId(cardId);
    return this.#get(`/cards/${cardId}/attachments`, {
      fields: 'id,name,url,mimeType,bytes,date,isUpload',
    });
  }

  /**
   * Busca cards acessíveis pela conta autenticada.
   * @param {{ query: string, limit?: number }} options
   */
  searchCards({ query, limit = 10 }) {
    return this.#get('/search', {
      query,
      modelTypes: 'cards',
      cards_limit: limit,
      card_fields: 'name,desc,url,shortUrl,shortLink,idList,idBoard,closed,dateLastActivity,due,labels,idMembers',
      partial: false,
    }).then((res) => res?.cards ?? []);
  }

  /** @param {string} listId cards abertos de uma lista */
  getListCards(listId) {
    assertValidId(listId);
    return this.#get(`/lists/${listId}/cards`, {
      filter: 'open',
      fields: 'name,desc,url,shortUrl,shortLink,idList,idBoard,closed,dateLastActivity,due,labels,idMembers',
    });
  }

  // ---------------------------------------------------------------------------
  // Internos
  // ---------------------------------------------------------------------------

  #get(path, query = {}) {
    return this.#request(path, query, { retriesLeft: 1 });
  }

  async #request(path, query, { retriesLeft }) {
    const url = buildUrl(path, query);
    const response = await this.#send(url);

    if (response.ok) {
      return parseJson(response);
    }

    if (response.status === 429) {
      const retryAfter = parseRetryAfter(response.headers.get('retry-after'));
      if (retriesLeft > 0 && retryAfter !== undefined && retryAfter <= MAX_AUTO_RETRY_WAIT_SECONDS) {
        await sleep(retryAfter * 1000);
        return this.#request(path, query, { retriesLeft: retriesLeft - 1 });
      }
      throw new TrelloError(
        ErrorCode.RATE_LIMITED,
        'Limite de requisições do Trello atingido. Aguarde alguns segundos e tente novamente.',
        { status: 429, retryAfterSeconds: retryAfter },
      );
    }

    throw await this.#httpError(response);
  }

  /** Único ponto de envio HTTP do cliente. Sempre GET. */
  async #send(url) {
    try {
      return await this.#fetch(url, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          Authorization: `OAuth oauth_consumer_key="${this.#apiKey}", oauth_token="${this.#token}"`,
        },
        signal: AbortSignal.timeout(this.#timeoutMs),
      });
    } catch (err) {
      if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
        throw new TrelloError(ErrorCode.TIMEOUT, 'A API do Trello não respondeu dentro do tempo limite.');
      }
      throw new TrelloError(ErrorCode.NETWORK, 'Falha de rede ao conectar à API do Trello. Verifique sua conexão.');
    }
  }

  /** @param {Response} response */
  async #httpError(response) {
    const status = response.status;

    if (status === 400) {
      const body = (await readTextSafely(response)).toLowerCase();
      if (body.includes('invalid id')) {
        return new TrelloError(ErrorCode.INVALID_ID, 'ID inválido para o Trello. Confira o ID ou a URL do card.', { status });
      }
      return new TrelloError(ErrorCode.INVALID_INPUT, 'O Trello recusou os parâmetros da requisição.', { status });
    }
    if (status === 401) {
      return new TrelloError(
        ErrorCode.AUTH_FAILED,
        'Autenticação recusada pelo Trello. Verifique TRELLO_API_KEY e TRELLO_TOKEN (podem estar inválidos ou revogados).',
        { status },
      );
    }
    if (status === 403) {
      return new TrelloError(ErrorCode.PERMISSION_DENIED, 'Sua conta não tem permissão para acessar este recurso.', { status });
    }
    if (status === 404) {
      return new TrelloError(
        ErrorCode.NOT_FOUND,
        'Recurso não encontrado. Confira o ID ou a URL, ou se sua conta tem acesso a ele.',
        { status },
      );
    }
    if (status >= 500) {
      return new TrelloError(ErrorCode.UPSTREAM_ERROR, `O Trello retornou erro interno (HTTP ${status}). Tente novamente mais tarde.`, { status });
    }
    return new TrelloError(ErrorCode.UPSTREAM_ERROR, `Erro HTTP ${status} na API do Trello.`, { status });
  }
}

/**
 * @param {string} id
 * @throws {TrelloError} INVALID_ID
 */
function assertValidId(id) {
  if (typeof id !== 'string' || !TRELLO_ID_PATTERN.test(id)) {
    throw new TrelloError(ErrorCode.INVALID_ID, 'ID inválido para o Trello.');
  }
}

/**
 * @param {string} path
 * @param {Record<string, string | number | boolean | undefined>} query
 * @returns {URL}
 */
function buildUrl(path, query) {
  const url = new URL(BASE_URL + path);
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) {
      url.searchParams.set(key, String(value));
    }
  }
  return url;
}

/** @param {Response} response */
async function parseJson(response) {
  try {
    return await response.json();
  } catch {
    throw new TrelloError(ErrorCode.BAD_RESPONSE, 'Resposta inesperada do Trello (JSON inválido).');
  }
}

/** @param {Response} response */
async function readTextSafely(response) {
  try {
    return await response.text();
  } catch {
    return '';
  }
}

/** @param {string | null} value */
function parseRetryAfter(value) {
  const seconds = Number(value);
  return Number.isFinite(seconds) && seconds >= 0 ? seconds : undefined;
}

/** @param {number} ms */
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
