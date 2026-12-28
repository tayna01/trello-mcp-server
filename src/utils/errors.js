/** Códigos estáveis de erro usados nas respostas das ferramentas. */
export const ErrorCode = Object.freeze({
  CONFIG: 'CONFIG',
  INVALID_INPUT: 'INVALID_INPUT',
  INVALID_REFERENCE: 'INVALID_REFERENCE',
  INVALID_ID: 'INVALID_ID',
  AUTH_FAILED: 'AUTH_FAILED',
  PERMISSION_DENIED: 'PERMISSION_DENIED',
  NOT_FOUND: 'NOT_FOUND',
  RATE_LIMITED: 'RATE_LIMITED',
  UPSTREAM_ERROR: 'UPSTREAM_ERROR',
  TIMEOUT: 'TIMEOUT',
  NETWORK: 'NETWORK',
  BAD_RESPONSE: 'BAD_RESPONSE',
  INTERNAL: 'INTERNAL',
});

/**
 * Erro de domínio. As mensagens são seguras para exibir: nunca contêm URLs
 * completas, chaves ou tokens.
 */
export class TrelloError extends Error {
  /**
   * @param {string} code
   * @param {string} message
   * @param {{ status?: number, retryAfterSeconds?: number }} [details]
   */
  constructor(code, message, details = {}) {
    super(message);
    this.name = 'TrelloError';
    this.code = code;
    this.status = details.status;
    this.retryAfterSeconds = details.retryAfterSeconds;
  }
}

export class ConfigError extends Error {
  /** @param {string} message */
  constructor(message) {
    super(message);
    this.name = 'ConfigError';
  }
}

/**
 * Converte qualquer erro em um objeto seguro para resposta ao cliente MCP.
 * @param {unknown} err
 * @returns {{ code: string, message: string, retryAfterSeconds?: number }}
 */
export function describeError(err) {
  if (err instanceof TrelloError) {
    return {
      code: err.code,
      message: err.message,
      ...(err.retryAfterSeconds !== undefined && { retryAfterSeconds: err.retryAfterSeconds }),
    };
  }
  if (err instanceof ConfigError) {
    return { code: ErrorCode.CONFIG, message: err.message };
  }
  return {
    code: ErrorCode.INTERNAL,
    message: 'Erro inesperado ao processar a requisição. Consulte o log local (sem credenciais).',
  };
}
