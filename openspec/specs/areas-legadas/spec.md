# areas-legadas

## Purpose

Painéis internos da POC em `/admin` (agenda da MJ) e `/parceiro` (balcão do parceiro), protegidos
por Basic Auth no middleware. Documentado em 26/12/2026 a partir do commit 10b2916
(`src/middleware.ts`, `src/app/(legado)/admin/`, `src/app/(legado)/parceiro/`).

## Requirements

### Requirement: Basic Auth em /admin e /parceiro

O middleware MUST exigir usuário e senha (`MJCLUB_ADMIN_USER`, `MJCLUB_ADMIN_PASSWORD`) em
`/admin` e `/parceiro`, comparando digests SHA-256 em tempo constante e aceitando `:` dentro da
senha. Em produção sem as variáveis o acesso MUST ser fechado; em desenvolvimento, liberado.

#### Scenario: Credencial errada

- **WHEN** o cabeçalho Basic traz usuário ou senha incorretos
- **THEN** a resposta é 401 com `WWW-Authenticate`

### Requirement: Pedido de fundo não abre caixa de senha

Pedidos de fundo (cabeçalho `Sec-Fetch-Mode` diferente de `navigate`, ou `Purpose`/`Sec-Purpose`
de prefetch) sem credencial MUST receber 401 SEM `WWW-Authenticate`.

#### Scenario: Prefetch do rodapé

- **WHEN** o navegador pré-carrega `/admin` a partir de um link do site da barbearia
- **THEN** recebe 401 silencioso e o cliente não vê caixa de senha

### Requirement: Sessão exigida nas páginas legadas

`/admin` MUST exigir sessão de tipo `staff` e `/parceiro` sessão de tipo `partner`; sem ela,
redirecionam para `/entrar`. A ação de status da agenda legada MUST aceitar só `confirmed`,
`completed`, `canceled` e `no_show`.

#### Scenario: Sem sessão de equipe legada

- **WHEN** alguém passa do Basic Auth mas não tem sessão `staff`
- **THEN** é redirecionado para `/entrar`

Observação (26/12/2026): no código atual nenhum fluxo cria sessão `staff` ou `partner`; o
`/entrar` só cria sessão de cliente ou abre o painel novo. Ver dúvida registrada em STATUS.md.
