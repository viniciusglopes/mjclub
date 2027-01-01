# saude-e-dados Specification

## Purpose
Escolha do driver de dados (memória ou Supabase), isolamento por tenant e sonda de
saúde para o orquestrador. Documentado em 01/01/2027 a partir de
`src/lib/db/index.ts` e `src/app/api/health/route.ts`.

## Requirements

### Requirement: Driver de dados escolhido pelo ambiente
O sistema SHALL usar o driver `supabase` quando `SUPABASE_URL` (ou o nome antigo
`NEXT_PUBLIC_SUPABASE_URL`) e `SUPABASE_SERVICE_ROLE_KEY` existirem, lidos em tempo de
execução; caso contrário, o driver `demo` em memória. Cada repositório MUST ser criado
para um único tenant informado por quem chama.

#### Scenario: Sem variáveis do Supabase
- **WHEN** as variáveis do Supabase não estão definidas
- **THEN** o app roda com os dados de demonstração em memória

### Requirement: Sonda de saúde sem tocar no banco
`GET /api/health` SHALL responder `status: "ok"`, o driver ativo, avisos e a hora, sem
consultar o banco. Em produção MUST avisar quando faltar `POC_SESSION_SECRET`, quando
faltar `SUPABASE_ANON_KEY` com driver `supabase`, ou quando o driver for `demo`.

#### Scenario: Produção sem segredo de sessão
- **WHEN** `POC_SESSION_SECRET` não está definida em produção
- **THEN** a sonda responde ok com um aviso de que os logins vão falhar
