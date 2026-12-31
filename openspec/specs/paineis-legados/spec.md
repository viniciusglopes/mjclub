# paineis-legados

> Criada em 31/12/2026 a partir do código da branch claude/mjclub-saas-poc-vo6dg9 (HEAD 10b2916).
> Código: `src/middleware.ts`, `src/app/(legado)/admin/*`, `src/app/(legado)/parceiro/*`.

## Purpose

Painéis da POC que ainda são só da MJ Barbearia: `/admin` (agenda do dia, serviços e membros) e
`/parceiro` (validação de código no balcão), protegidos por Basic Auth até existir login real.

## Requirements

### Requirement: Basic Auth em /admin e /parceiro
O middleware SHALL exigir usuário e senha (`MJCLUB_ADMIN_USER` / `MJCLUB_ADMIN_PASSWORD`) em
`/admin` e `/parceiro`, comparando por digest SHA-256 em tempo constante e aceitando `:` na senha.
Em produção sem as variáveis o acesso MUST ser negado; em desenvolvimento é liberado.

#### Scenario: Credencial errada
- **WHEN** a navegação traz Basic Auth com senha errada
- **THEN** a resposta é 401 com `WWW-Authenticate`

#### Scenario: Produção sem credenciais configuradas
- **WHEN** as variáveis não estão definidas e o ambiente é produção
- **THEN** o painel não abre

### Requirement: Pedido de fundo não abre caixa de senha
Pedidos que não são navegação (`Sec-Fetch-Mode` diferente de `navigate`, ou `Purpose`/`Sec-Purpose`
de prefetch) SHALL receber 401 sem `WWW-Authenticate`. Sem `Sec-Fetch-Mode` conta como navegação.

#### Scenario: Prefetch do link do rodapé
- **WHEN** o navegador pré-carrega `/admin` a partir de um link na página da barbearia
- **THEN** a resposta é 401 silencioso e o cliente não vê caixa de senha

### Requirement: Acesso por tipo de sessão
Além do Basic Auth, `/admin` e sua ação de status SHALL exigir sessão do tipo `staff`, e
`/parceiro` e a validação SHALL exigir sessão do tipo `partner`; sem ela, redireciona para
`/entrar`. A ação de status de `/admin` aceita só `confirmed`, `completed`, `canceled` e `no_show`.

#### Scenario: Sem sessão de equipe da POC
- **WHEN** alguém passa pelo Basic Auth de `/admin` sem sessão `staff`
- **THEN** é redirecionado para `/entrar`
