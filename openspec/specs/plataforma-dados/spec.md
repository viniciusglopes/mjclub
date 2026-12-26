# plataforma-dados

## Purpose

Camada de dados plugável (driver `demo` em memória ou `supabase`), tenant legado e sonda de saúde
para o orquestrador. Documentado em 26/12/2026 a partir do commit 10b2916 (`src/lib/db/index.ts`,
`src/app/api/health/route.ts`).

## Requirements

### Requirement: Escolha do driver pelo ambiente

O sistema MUST usar o driver `supabase` quando existirem a URL do projeto (`SUPABASE_URL` ou
`NEXT_PUBLIC_SUPABASE_URL`) e `SUPABASE_SERVICE_ROLE_KEY`, lidas em tempo de execução; caso
contrário MUST usar o driver `demo`, com dados em memória do seed. O repositório MUST ser criado por
barbearia, com o `tenantId` vindo de quem chama.

#### Scenario: Sem variáveis do Supabase

- **WHEN** a aplicação sobe sem a chave de service role
- **THEN** roda com o driver `demo` e as telas funcionam com o seed da MJ Barbearia

### Requirement: Tenant das áreas legadas

`/entrar`, `/minha-conta`, `/admin` e `/parceiro` MUST operar sobre o tenant `MJCLUB_TENANT_ID`
ou, sem ele, o id da MJ Barbearia do seed.

#### Scenario: Variável não definida

- **WHEN** `MJCLUB_TENANT_ID` não está definida
- **THEN** as áreas legadas usam o tenant da MJ Barbearia do seed

### Requirement: Sonda de saúde sem tocar no banco

`GET /api/health` MUST responder `status: ok`, o driver ativo, a lista de avisos e o horário, sem
consultar o banco. Em produção MUST avisar quando faltar `POC_SESSION_SECRET`, quando o driver for
`supabase` sem `SUPABASE_ANON_KEY` e quando estiver rodando com o driver `demo`.

#### Scenario: Produção em memória

- **WHEN** a sonda é chamada em produção com o driver `demo`
- **THEN** a resposta é `ok` com aviso de que os dados estão em memória
