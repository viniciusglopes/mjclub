# painel-agenda

> Documentado em 28/12/2026 a partir do commit 10b2916.
> Código: `src/app/painel/[slug]/page.tsx`, `src/app/painel/actions.ts`, `supabase/migrations/20261030120000_f2_papeis_e_rls.sql`, `supabase/migrations/20261219120000_custos.sql`.

## Purpose

Agenda do dia da barbearia no painel: lista de atendimentos por data e profissional, lançamento manual, mudança de status e conclusão com forma de pagamento.

## Requirements

### Requirement: Agenda por dia e profissional

A agenda SHALL mostrar os atendimentos do dia escolhido (`?data=`, padrão hoje em Brasília) e permitir filtro por profissional (`?profissional=`) para dono e gerente. O barbeiro MUST ver só os próprios atendimentos (RLS restritiva) e não usa o filtro.

#### Scenario: Barbeiro abre a agenda
- **WHEN** um barbeiro abre `/painel/<slug>`
- **THEN** vê só os atendimentos ligados ao profissional dele

### Requirement: Lançamento manual

A equipe SHALL lançar atendimento com nome, telefone com DDD, data, horário, profissional e serviço; o profissional precisa estar ativo e fazer o serviço. O barbeiro agenda só para si, independentemente do formulário. O preço gravado é o de tabela do serviço. Horário sobreposto é recusado com "Esse horário já está ocupado."

#### Scenario: Sobreposição
- **WHEN** a equipe lança atendimento em horário já ocupado pelo mesmo profissional
- **THEN** o campo horário mostra "Esse horário já está ocupado."

### Requirement: Status e conclusão com forma de pagamento

Os status aceitos são pending, confirmed, completed, canceled e no_show. Marcar como atendido SHALL exigir a forma de pagamento (Pix, Dinheiro, Débito, Crédito ou Plano do clube) pela função `complete_appointment`, que congela valor cobrado, taxa e comissão. O barbeiro conclui só o próprio e não troca uma forma já registrada; dono e gerente corrigem. Atendimento cancelado ou com falta não pode ser concluído. O barbeiro só altera o status do atendimento, sem reprecificar nem passar para colega.

#### Scenario: Concluir sem forma
- **WHEN** alguém tenta mudar o status para atendido pela ação genérica
- **THEN** recebe "Escolha a forma de pagamento para marcar como atendido."

#### Scenario: Barbeiro corrige forma registrada
- **WHEN** um barbeiro tenta trocar a forma de pagamento de um atendimento já concluído
- **THEN** o banco recusa com "Só dono ou gerente corrige a forma de pagamento."
