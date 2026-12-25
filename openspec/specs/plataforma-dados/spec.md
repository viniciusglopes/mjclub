# plataforma-dados

> Criado em 24/12/2026 a partir do código da branch claude/mjclub-saas-poc-vo6dg9 (último commit 10b2916).

## Purpose

Base técnica: escolha do driver de dados, isolamento por barbearia, RLS e sonda de saúde do container. Código em `src/lib/db/`, `src/app/api/health/route.ts` e `supabase/migrations/`.

## Requirements

### Requirement: Driver de dados plugável
O sistema SHALL usar o driver `supabase` quando `SUPABASE_URL` (ou o nome antigo `NEXT_PUBLIC_SUPABASE_URL`) e `SUPABASE_SERVICE_ROLE_KEY` existem, e o driver `demo` (memória, semeado de `src/lib/db/seed.ts`) quando faltam. A URL é lida em tempo de execução. Cada repositório é criado com o `tenantId` de quem chama; nenhum tenant fica guardado no processo.

#### Scenario: Sem variáveis do Supabase
- **WHEN** o app sobe sem `SUPABASE_SERVICE_ROLE_KEY`
- **THEN** roda com dados em memória

### Requirement: Tenant legado
As rotas `/entrar`, `/minha-conta`, `/admin` e `/parceiro` MUST usar o tenant de `MJCLUB_TENANT_ID` ou, sem ela, o tenant do seed.

#### Scenario: Variável ausente
- **WHEN** `MJCLUB_TENANT_ID` não está definida
- **THEN** essas rotas usam o tenant da MJ Barbearia do seed

### Requirement: Isolamento no banco
Toda tabela de negócio SHALL ter `tenant_id` e RLS ligada; a vitrine (serviços, planos, parceiros, ofertas) é legível por `anon`; gatilhos MUST recusar vínculos entre registros de barbearias diferentes (ex.: serviço e profissional de barbearias distintas).

#### Scenario: Vínculo cruzado
- **WHEN** alguém tenta ligar um profissional a um serviço de outra barbearia
- **THEN** o banco recusa com "Serviço e profissional são de barbearias diferentes."

### Requirement: Sonda de saúde sem tocar no banco
`GET /api/health` SHALL responder `status: ok`, o driver ativo, avisos e o horário, sem consultar o banco. Em produção avisa quando falta `POC_SESSION_SECRET`, quando falta `SUPABASE_ANON_KEY` com driver supabase e quando roda com dados em memória.

#### Scenario: Produção sem segredo da sessão
- **WHEN** a sonda roda em produção sem `POC_SESSION_SECRET`
- **THEN** responde ok com um aviso de que entrar vai falhar
