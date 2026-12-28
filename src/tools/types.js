/**
 * Contrato de uma ferramenta MCP do projeto (usado só para documentação via JSDoc).
 * @typedef {object} ToolDefinition
 * @property {string} name nome exposto ao cliente MCP (snake_case)
 * @property {string} title título legível
 * @property {string} description descrição mostrada ao modelo
 * @property {Record<string, import('zod').ZodType>} inputSchema shape Zod dos parâmetros
 * @property {(client: import('../trello/client.js').TrelloClient, args: any) => Promise<unknown>} run
 */

export {};
