# Política de segurança

Este projeto é um servidor MCP **somente leitura** para consultar cards do Trello. Ele acessa
a API oficial do Trello com as credenciais de quem o instala, por isso a proteção dessas
credenciais é a parte mais importante da segurança no uso.

## Como reportar uma vulnerabilidade

Não abra uma issue pública para falhas de segurança. Use um canal privado:

1. Acesse a aba **Security** do repositório no GitHub.
2. Clique em **Report a vulnerability** para abrir um aviso de segurança privado.

Se esse recurso não estiver disponível, entre em contato com o mantenedor por meio dos
canais privados oferecidos pelo próprio GitHub, sem divulgar detalhes publicamente.

Ao reportar, informe, se possível:

- a versão ou o commit afetado;
- os passos para reproduzir o problema;
- o impacto que você considera provável.

Não inclua chaves, tokens ou dados reais de quadros e cards no relato. Se precisar mostrar um
exemplo, substitua os valores sensíveis por placeholders.

## Tratamento responsável

- Pedimos que você **não divulgue** a vulnerabilidade publicamente antes de haver uma correção
  ou um prazo combinado com o mantenedor.
- Vamos confirmar o recebimento do relato, avaliar o impacto e trabalhar em uma correção.
- Após a correção, a vulnerabilidade pode ser divulgada, com crédito a quem reportou, se essa
  pessoa desejar.

## Boas práticas para quem usa o servidor

### Nunca compartilhe credenciais

- **Não envie** a sua `TRELLO_API_KEY` nem o seu `TRELLO_TOKEN` em issues, pull requests,
  mensagens, capturas de tela, logs, prints de terminal ou conversas com terceiros.
- Trate o token como uma senha. Quem tiver o token acessa os dados que a sua conta pode ver.

### Mantenha as credenciais somente no `.env`

- Guarde as credenciais no arquivo `.env` na pasta do projeto, criado a partir de
  `.env.example`.
- O `.gitignore` já impede que `.env` e arquivos de credenciais sejam versionados. Confirme
  isso antes de cada commit com `git status`.
- Se preferir, defina as variáveis no ambiente do sistema operacional. Não as coloque em
  arquivos versionados, como `package.json`, scripts ou a configuração do Claude Code
  compartilhada no repositório.

### Use um token com permissão mínima

- Como este servidor só lê dados, use um token **somente leitura** sempre que possível. Gere-o
  com o parâmetro `scope=read` (veja o README).
- Defina uma validade (`expiration`) para o token e renove-o periodicamente.
- Revogue o token em <https://trello.com/my/account> (seção de tokens) se ele for exposto ou
  se você não precisar mais dele.

### Se uma credencial vazar

1. **Revogue ou gere novamente** a chave e o token imediatamente, antes de qualquer outra ação.
   Apagar o commit ou o arquivo não basta: o valor pode já ter sido copiado ou indexado.
2. Atualize o `.env` local com as novas credenciais.
3. Verifique o histórico de atividade da sua conta no Trello.

## Escopo de segurança do servidor

- Todas as requisições à API do Trello usam o método `GET`. O servidor não cria, altera,
  move nem exclui cards, quadros, listas ou comentários.
- As credenciais são enviadas no cabeçalho `Authorization`, nunca na URL.
- Logs são escritos somente em `stderr` e passam por redação de credenciais.
- Mensagens de erro retornadas às ferramentas não incluem chaves, tokens nem URLs completas.
- Os downloads de anexos não são feitos: apenas os metadados são consultados.
