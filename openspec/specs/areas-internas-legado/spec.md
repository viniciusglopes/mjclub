# areas-internas-legado Specification

## Purpose
Painéis antigos da POC (`/admin` da barbearia e `/parceiro`) e a proteção por Basic
Auth no middleware. Documentado em 01/01/2027 a partir de `src/middleware.ts` e
`src/app/(legado)/{admin,parceiro}`.

## Requirements

### Requirement: Basic Auth em /admin e /parceiro
O middleware SHALL exigir Basic Auth com `MJCLUB_ADMIN_USER` e `MJCLUB_ADMIN_PASSWORD`
em `/admin` e `/parceiro`, comparando digests SHA-256 em tempo constante e aceitando
`:` dentro da senha. Sem as variáveis, MUST negar em produção e liberar em
desenvolvimento.

#### Scenario: Credencial errada
- **WHEN** o cabeçalho `Authorization` não confere
- **THEN** a resposta é 401 com `WWW-Authenticate`

#### Scenario: Pedido de fundo (prefetch)
- **WHEN** o pedido não é navegação (`Sec-Fetch-Mode` diferente de `navigate`, ou marcado como prefetch)
- **THEN** a resposta é 401 sem `WWW-Authenticate`, para o navegador não abrir a caixa de senha

### Requirement: Sessão por tipo nas páginas legado
`/admin` SHALL exigir sessão do tipo `staff` e `/parceiro` sessão do tipo `partner`;
sem ela, redirecionam para `/entrar`. A ação do `/admin` permite mudar o status do
atendimento para `confirmed`, `completed`, `canceled` ou `no_show`.

Observação (01/01/2027): no código atual nenhum fluxo cria sessão `staff` ou
`partner` (o `/entrar` só cria sessão de cliente e a assinatura só de membro), então
essas duas páginas redirecionam sempre para `/entrar`.

#### Scenario: Sessão de cliente em /admin
- **WHEN** alguém com sessão de cliente abre `/admin`
- **THEN** é redirecionado para `/entrar`
