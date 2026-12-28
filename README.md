# Trello MCP (somente leitura)

Servidor MCP local em Node.js que permite ao Claude Code consultar cards do Trello
por meio da API REST oficial. Funciona globalmente: uma vez registrado, fica disponível
em qualquer repositório.

## Garantias

- **Somente leitura:** todas as requisições usam `GET`. Não há criação, edição, movimentação
  nem exclusão de cards. Os testes verificam que apenas `GET` é usado.
- **Credenciais protegidas:** a chave e o token ficam no `.env` e são enviados no cabeçalho
  `Authorization`, nunca na URL. Nenhuma ferramenta retorna ou registra esses valores.
- **Escopo da conta:** só são acessados os dados que a conta autenticada pode ver.

## Ferramentas

| Ferramenta | Parâmetros | Retorna |
| --- | --- | --- |
| `get_card` | `card` (URL, shortLink ou ID) | Título, descrição, URL, quadro, lista, etiquetas, responsáveis, datas, contadores |
| `get_comments` | `card`, `limit` (1–100, padrão 50), `before` (paginação) | Comentários com autor e data |
| `get_checklists` | `card` | Checklists, itens, estado de conclusão e itens pendentes |
| `get_attachments` | `card` | Nome, tipo, URL e data de inclusão. **Não baixa arquivos.** |
| `search_cards` | `query`, `limit` (1–100, padrão 10) | Cards da conta que correspondem ao termo |
| `get_related_cards` | `card`, `limit` (1–20, padrão 5) | Sugestões de cards similares, com motivos |

`get_related_cards` retorna **sugestões de similaridade**, não relações comprovadas. Cada
resultado traz os motivos (termos em comum, etiquetas, responsáveis, mesma lista) e um
aviso de que a relação deve ser confirmada manualmente.

## Requisitos

- Node.js 18 ou superior (testado com Node 22).
- Chave de API e token do Trello: <https://trello.com/power-ups/admin>.

## Instalação

```bash
cd C:\Users\tayna.silva\.claude\mcp-servers\trello
npm install
```

## Configuração das credenciais

Crie (ou mantenha) um arquivo `.env` **na pasta do projeto** com:

```env
TRELLO_API_KEY=sua_chave
TRELLO_TOKEN=seu_token
```

O servidor procura `.env` e, se ele não existir, `.env.txt` (o Windows costuma ocultar a
extensão e salvar `.env` como `.env.txt`). Você pode renomear para `.env`, que é o nome
recomendado. Variáveis já definidas no ambiente têm prioridade sobre o arquivo.

O arquivo de credenciais está no `.gitignore` e não deve ser versionado.

## Verificação

```bash
npm run test:connection   # autenticação e acesso básico (não exibe credenciais)
npm run test:tools        # executa cada ferramenta contra a API real
npm run test:mcp          # sobe o servidor via STDIO e valida o protocolo MCP
npm test                  # todos os testes acima
```

## Registro no Claude Code

Registro global no escopo de usuário (vale para todos os repositórios):

```bash
claude mcp add --scope user trello -- node "C:/Users/tayna.silva/.claude/mcp-servers/trello/src/index.js"
```

Para conferir:

```bash
claude mcp list
```

Dentro do Claude Code, use `/mcp` para ver o status. As credenciais não precisam ser passadas
no comando: o servidor as lê do `.env` do projeto.

Se você mover a pasta do projeto, registre novamente com o novo caminho (remova o antigo
com `claude mcp remove trello -s user`).

## Uso

Exemplos de pedidos ao Claude Code:

- "Mostre o card https://trello.com/c/AbCd1234/titulo"
- "Quais comentários o card 64f1... tem?"
- "Quais itens pendentes existem nas checklists deste card?"
- "Pesquise cards sobre 'relatório mensal'"
- "Sugira cards relacionados a este card"

## Limites e erros

- **Limite de requisições:** a API do Trello limita o volume de chamadas. Em caso de HTTP 429
  o servidor repete uma vez quando a espera informada é de até 5 segundos; caso contrário,
  informa o tempo de espera.
- **Tempo limite:** cada requisição tem 15 segundos.
- **Códigos de erro retornados:**

| Código | Significado |
| --- | --- |
| `INVALID_REFERENCE` | URL ou texto não reconhecido como card do Trello |
| `INVALID_ID` | ID rejeitado pelo Trello |
| `AUTH_FAILED` | Chave ou token inválidos ou revogados |
| `PERMISSION_DENIED` | A conta não tem permissão para o recurso |
| `NOT_FOUND` | ID inexistente ou sem acesso |
| `RATE_LIMITED` | Limite de requisições atingido |
| `UPSTREAM_ERROR` | Erro do próprio Trello (5xx) |
| `TIMEOUT` / `NETWORK` | Falha de conexão |

- **Limitação da API:** comentários são obtidos pelas ações do tipo `commentCard` e são
  paginados com `before`. Anexos são apenas metadados; arquivos não são baixados.

## Estrutura

```
src/
  index.js              ponto de entrada STDIO
  server.js             montagem do servidor MCP e tratamento de erros das ferramentas
  config.js             carregamento e validação das credenciais (dotenv + Zod)
  trello/
    client.js           cliente da API do Trello (somente GET)
    normalize.js        conversão das respostas em objetos estáveis
  tools/                uma ferramenta por arquivo + schemas Zod compartilhados
  utils/                erros, logger (stderr, com redação), referência de card, texto
scripts/                testes de conexão, das ferramentas e do protocolo
```

Os logs são escritos somente em stderr, porque stdout é o canal do protocolo MCP.
