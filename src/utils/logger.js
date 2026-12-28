/**
 * Logger que escreve somente em stderr. stdout é reservado para o protocolo MCP.
 * Valores sensíveis registrados aqui são substituídos antes da escrita.
 */

/** @type {string[]} */
let secrets = [];

/** @param {string[]} values credenciais a serem ocultadas de qualquer log */
export function registerSecrets(values) {
  secrets = values.filter((v) => typeof v === 'string' && v.length >= 4);
}

/**
 * @param {unknown} text
 * @returns {string}
 */
export function redact(text) {
  let out = String(text);
  for (const secret of secrets) {
    out = out.split(secret).join('[REDACTED]');
  }
  return out.replace(/((?:key|token|oauth_token|oauth_consumer_key)=)[^&\s"']+/gi, '$1[REDACTED]');
}

/** @param {'INFO' | 'WARN' | 'ERROR'} level @param {unknown} message */
function write(level, message) {
  process.stderr.write(`[trello-mcp] ${level} ${redact(message)}\n`);
}

export const log = {
  info: (message) => write('INFO', message),
  warn: (message) => write('WARN', message),
  error: (message) => write('ERROR', message),
};
