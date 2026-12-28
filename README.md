# Trello MCP (somente leitura)

Servidor [MCP](https://modelcontextprotocol.io) local, em Node.js, que permite ao Claude Code
consultar cards do Trello por meio da API REST oficial. Depois de registrado no escopo de
usuário, ele fica disponível em qualquer repositório.

## Garantias

- **Somente leitura:** todas as requisições usam `GET`. Não há criação, edição, movimentação
  nem exclusão de cards. Os testes verificam que apenas `GET` é usado.
- **Credenciais protegidas:** a chave e o token ficam no arquivo `.env` local e são enviados no
  cabeçalho `Authorization`, nunca na URL. Nenhuma ferramenta retorna ou registra esses valores.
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

- [Node.js](https://nodejs.org) 18 ou superior (testado com Node 22).
- [Git](https://git-scm.com), para clonar o projeto.
- [Claude Code](https://docs.claude.com/claude-code) instalado e funcionando.
- Uma chave de API e um token do Trello (veja a seção abaixo).

## 1. Obter as credenciais do Trello

1. Acesse <https://trello.com/power-ups/admin> e crie um Power-Up. Ele serve apenas para
   gerar a chave de API.
2. Na aba **API key**, copie a sua chave de API.
3. Gere um token somente leitura abrindo esta URL no navegador, com a sua chave no lugar de
   `SUA_API_KEY`:

   ```text
   https://trello.com/1/authorize?expiration=30days&scope=read&response_type=token&name=trello-mcp&key=SUA_API_KEY
   ```

   Ao autorizar, o Trello exibe o token. Copie-o.

Use um token com `scope=read` e uma validade definida. Não compartilhe a chave nem o token
com ninguém (veja [SECURITY.md](SECURITY.md)).

## 2. Clonar e instalar

Os comandos abaixo valem para **Windows, Linux e macOS**. Execute-os em um terminal (PowerShell,
Prompt de Comando, Terminal ou similar).

```bash
git clone https://github.com/tayna01/trello-mcp-server.git
cd trello-mcp-server
npm install
```

Guarde a **pasta completa** do projeto. Você vai precisar dela na etapa 4.

## 3. Configurar as credenciais

1. Copie o arquivo de exemplo para `.env`, na pasta do projeto:

   | Sistema | Comando |
   | --- | --- |
   | Windows (PowerShell) | `Copy-Item .env.example .env` |
   | Windows (Prompt de Comando) | `copy .env.example .env` |
   | Linux e macOS | `cp .env.example .env` |

2. Abra o `.env` em um editor de texto e preencha os valores:

   ```env
   TRELLO_API_KEY=sua_chave_de_api
   TRELLO_TOKEN=seu_token
   ```

O arquivo `.env.example` contém apenas as variáveis, sem valores. O `.env` é ignorado pelo Git
e **não deve ser versionado nem compartilhado**.

> **Windows:** o Explorador de Arquivos pode ocultar extensões e salvar o arquivo como
> `.env.txt`. O servidor aceita `.env.txt` como alternativa, mas o nome recomendado é `.env`.
> Variáveis já definidas no ambiente têm prioridade sobre o arquivo.

## 4. Verificar a instalação

Ainda na pasta do projeto:

```bash
npm run test:connection   # autenticação e acesso básico (não exibe credenciais)
npm run test:tools        # executa cada ferramenta contra a API real
npm run test:mcp          # sobe o servidor via STDIO e valida o protocolo MCP
npm test                  # todos os testes acima
```

Os três testes usam a API real do Trello e precisam das credenciais do `.env` e de acesso à
internet. O `test:tools` também exige que a conta tenha pelo menos um card aberto; sem ele, o
teste informa um aviso e termina com erro.

## 5. Registrar o servidor no Claude Code

Registre o servidor no **escopo de usuário**, para que ele valha em todos os repositórios.
Use o **caminho absoluto** da pasta do projeto clonado.

**Linux e macOS:**

```bash
claude mcp add --scope user trello -- node /caminho/completo/para/trello-mcp-server/src/index.js
```

**Windows (PowerShell):**

```powershell
claude mcp add --scope user trello -- node "C:\caminho\completo\para\trello-mcp-server\src\index.js"
```

Substitua o caminho pelo local onde você clonou o projeto. Para obtê-lo, entre na pasta e
execute `pwd` (Linux e macOS) ou `(Get-Location).Path` (PowerShell).

Confira o registro:

```bash
claude mcp list
```

Dentro do Claude Code, use `/mcp` para ver o status do servidor. As ferramentas aparecem com
o prefixo `mcp__trello__`, por exemplo `mcp__trello__get_card`.

As credenciais **não** precisam ser passadas no comando de registro: o servidor as lê do
`.env` da pasta do projeto.

Se você mover a pasta do projeto, registre o servidor novamente com o novo caminho:

```bash
claude mcp remove trello -s user
```

Depois, execute o comando de registro da seção anterior com o novo caminho.

## Uso

Exemplos de pedidos ao Claude Code:

- "Mostre o card https://trello.com/c/AbCd1234/titulo"
- "Quais comentários o card 64f1... tem?"
- "Quais itens pendentes existem nas checklists deste card?"
- "Pesquise cards sobre 'relatório mensal'"
- "Sugira cards relacionados a este card"

Um card pode ser informado pela URL (`https://trello.com/c/...`), pelo shortLink de 8
caracteres ou pelo ID de 24 caracteres.

## Limites e erros

- **Limite de requisições:** a API do Trello limita o volume de chamadas. Em caso de HTTP 429,
  o servidor repete a requisição uma vez quando a espera informada é de até 5 segundos; caso
  contrário, informa o tempo de espera.
- **Tempo limite:** cada requisição tem 15 segundos.
- **Códigos de erro retornados:**

| Código | Significado |
| --- | --- |
| `INVALID_REFERENCE` | URL ou texto não reconhecido como card do Trello |
| `INVALID_ID` | ID rejeitado pelo Trello |
| `INVALID_INPUT` | Parâmetros recusados pelo Trello |
| `AUTH_FAILED` | Chave ou token inválidos ou revogados |
| `PERMISSION_DENIED` | A conta não tem permissão para o recurso |
| `NOT_FOUND` | ID inexistente ou sem acesso |
| `RATE_LIMITED` | Limite de requisições atingido |
| `UPSTREAM_ERROR` | Erro do próprio Trello (5xx ou outro status inesperado) |
| `TIMEOUT` / `NETWORK` | Falha de conexão |
| `BAD_RESPONSE` | Resposta do Trello que não é JSON válido |
| `CONFIG` | Credenciais ausentes |
| `INTERNAL` | Erro inesperado; detalhes são registrados apenas no log local, sem credenciais |

- **Limitação da API:** comentários são obtidos pelas ações do tipo `commentCard` e são
  paginados com `before`. Anexos são apenas metadados; arquivos não são baixados.

## Solução de problemas

- **`CONFIG` / "Credenciais incompletas":** confira se o `.env` está na pasta do projeto, se o
  nome do arquivo é `.env` (e não `.env.txt`) e se as duas variáveis estão preenchidas.
- **`AUTH_FAILED`:** gere novamente o token pela URL da seção 1 e atualize o `.env`.
- **O servidor não aparece no `/mcp`:** confira o caminho usado no `claude mcp add` e execute
  `npm run test:mcp` para validar o servidor isoladamente.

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

## Segurança

Veja [SECURITY.md](SECURITY.md) para reportar vulnerabilidades e para as boas práticas de
manuseio de credenciais.

## Licença

Distribuído sob a [licença MIT](LICENSE).
