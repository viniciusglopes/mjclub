# areas-legadas-e-saude

> Documentado em 28/12/2026 a partir do commit 10b2916.
> Código: `src/middleware.ts`, `src/app/(legado)/admin/`, `src/app/(legado)/parceiro/`, `src/app/api/health/route.ts`, `src/lib/db/index.ts`.

## Purpose

Proteção por Basic Auth das áreas internas da POC (`/admin` da barbearia legada e `/parceiro`), escolha do driver de dados e sonda de saúde para o orquestrador.

## Requirements

### Requirement: Basic Auth em /admin e /parceiro

O middleware SHALL exigir usuário e senha (`MJCLUB_ADMIN_USER` e `MJCLUB_ADMIN_PASSWORD`) em `/admin` e `/parceiro`, comparando por digest SHA-256 em tempo constante; só o primeiro `:` separa usuário de senha. Sem as variáveis, em produção o acesso MUST ser negado; em desenvolvimento é liberado. Pedido de fundo do navegador (`Sec-Fetch-Mode` diferente de `navigate` ou cabeçalho de prefetch) recebe 401 sem `WWW-Authenticate`, para não abrir a caixa de senha na página pública.

#### Scenario: Prefetch do link do rodapé
- **WHEN** o navegador pré-carrega `/admin` a partir do site da barbearia
- **THEN** recebe 401 sem pedir senha ao visitante

#### Scenario: Navegação sem credenciais
- **WHEN** alguém abre `/admin` diretamente sem o cabeçalho `Authorization`
- **THEN** recebe 401 com `WWW-Authenticate: Basic`

### Requirement: Sessão exigida nas áreas legadas

Além do Basic Auth, `/admin` SHALL exigir sessão do tipo equipe e `/parceiro` sessão do tipo parceiro, senão redirecionam para `/entrar`. Na agenda do `/admin` os status aceitos são confirmed, completed, canceled e no_show, sempre na barbearia legada (`MJCLUB_TENANT_ID`). No código atual nenhuma ação cria sessão de equipe ou de parceiro; o `/entrar` só cria sessão de cliente ou leva ao `/painel`.

#### Scenario: Sem sessão de equipe
- **WHEN** alguém passa pelo Basic Auth mas não tem sessão de equipe
- **THEN** é redirecionado para `/entrar`

### Requirement: Driver de dados

O sistema SHALL usar o driver `supabase` quando `SUPABASE_URL` (ou `NEXT_PUBLIC_SUPABASE_URL`) e `SUPABASE_SERVICE_ROLE_KEY` existem e o driver `demo` em memória caso contrário, com o tenant sempre passado por quem chama.

#### Scenario: Sem variáveis do Supabase
- **WHEN** o app sobe sem as variáveis do Supabase
- **THEN** roda com os dados de demonstração em memória

### Requirement: Sonda de saúde

`GET /api/health` SHALL responder sem tocar no banco com `status`, `driver`, `warnings` e horário. Em produção avisa quando falta `POC_SESSION_SECRET`, quando falta `SUPABASE_ANON_KEY` com driver supabase e quando roda no driver demo.

#### Scenario: Produção com dados em memória
- **WHEN** a sonda é chamada em produção sem as variáveis do Supabase
- **THEN** responde `status: ok`, `driver: demo` e um aviso de dados em memória
