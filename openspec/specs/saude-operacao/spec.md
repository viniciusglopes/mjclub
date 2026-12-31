# saude-operacao

> Criada em 31/12/2026 a partir do código da branch claude/mjclub-saas-poc-vo6dg9 (HEAD 10b2916).
> Código: `src/app/api/health/route.ts`, `src/lib/db/index.ts`, `next.config.ts`, `Dockerfile`.

## Purpose

Sonda de saúde para o orquestrador e escolha do driver de dados por ambiente.

## Requirements

### Requirement: Health check sem banco
`GET /api/health` SHALL responder JSON com `status: "ok"`, o driver ativo, avisos e horário, sem
consultar o banco. Em produção MUST avisar quando `POC_SESSION_SECRET` falta, quando o driver é
`supabase` sem `SUPABASE_ANON_KEY` e quando o app roda no driver `demo`.

#### Scenario: Produção em memória
- **WHEN** o app roda em produção sem as variáveis do Supabase
- **THEN** o health responde ok com `driver: "demo"` e um aviso de dados em memória

### Requirement: Driver de dados por ambiente
O sistema SHALL usar o driver `supabase` quando `SUPABASE_URL` (ou `NEXT_PUBLIC_SUPABASE_URL`) e
`SUPABASE_SERVICE_ROLE_KEY` existem, lidas em tempo de execução, e o driver `demo` (memória)
caso contrário. O tenant das áreas legadas SHALL vir de `MJCLUB_TENANT_ID` ou do tenant do seed.

#### Scenario: Ambiente local sem variáveis
- **WHEN** o app sobe sem as variáveis do Supabase
- **THEN** roda com os dados de demonstração em memória
