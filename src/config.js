import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';
import { ConfigError } from './utils/errors.js';

/** Raiz do projeto (independe do diretório de trabalho do Claude Code). */
export const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/**
 * Arquivos de credenciais procurados na raiz do projeto, em ordem.
 * `.env.txt` é aceito porque o Windows oculta a extensão por padrão e pode
 * salvar `.env` como `.env.txt`.
 */
const ENV_FILE_CANDIDATES = ['.env', '.env.txt'];

const CredentialsSchema = z.object({
  TRELLO_API_KEY: z.string().trim().min(1, 'TRELLO_API_KEY ausente'),
  TRELLO_TOKEN: z.string().trim().min(1, 'TRELLO_TOKEN ausente'),
});

/**
 * Carrega o primeiro arquivo de credenciais encontrado. Variáveis já definidas
 * no ambiente têm prioridade sobre o arquivo (dotenv não sobrescreve).
 * @returns {string | null} nome do arquivo carregado (nunca o conteúdo)
 */
function loadEnvFile() {
  for (const name of ENV_FILE_CANDIDATES) {
    const fullPath = path.join(PROJECT_ROOT, name);
    if (existsSync(fullPath)) {
      // quiet: true evita que o dotenv escreva em stdout, que é o canal do protocolo MCP.
      dotenv.config({ path: fullPath, quiet: true, override: false });
      return name;
    }
  }
  return null;
}

/**
 * @returns {{ apiKey: string, token: string, envSource: string | null }}
 * @throws {ConfigError} se as credenciais estiverem ausentes. A mensagem nunca inclui valores.
 */
export function loadConfig() {
  const envSource = loadEnvFile();
  const parsed = CredentialsSchema.safeParse(process.env);

  if (!parsed.success) {
    const missing = [...new Set(parsed.error.issues.map((issue) => issue.path.join('.')))];
    throw new ConfigError(
      `Credenciais incompletas. Defina ${missing.join(', ')} em um arquivo .env na pasta do projeto ` +
        '(ou nas variáveis de ambiente). Os valores não são exibidos por segurança.',
    );
  }

  return {
    apiKey: parsed.data.TRELLO_API_KEY,
    token: parsed.data.TRELLO_TOKEN,
    envSource,
  };
}
