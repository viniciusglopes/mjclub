# painel-agenda

## Purpose

Agenda do dia no painel (`/painel/<slug>`), status dos atendimentos com forma de pagamento,
agendamento pelo balcão e grade de horários. Documentado em 26/12/2026 a partir do commit 10b2916
(`src/app/painel/actions.ts`, `src/app/painel/[slug]/page.tsx`, `src/app/painel/[slug]/horarios/`,
migrations `20261030120000_f2_papeis_e_rls.sql` e `20261219120000_custos.sql`).

## Requirements

### Requirement: Barbeiro só vê e altera a própria agenda

A RLS MUST restringir o barbeiro aos atendimentos do próprio profissional (ou em que ele é o
cliente), MUST impedir que ele apague atendimento, e um gatilho no banco MUST permitir que ele altere só o status e a observação.
Ao agendar pelo painel, o barbeiro MUST agendar só para si, ignorando o profissional enviado.

#### Scenario: Barbeiro envia outro profissional no formulário

- **WHEN** um barbeiro cria agendamento escolhendo um colega
- **THEN** o agendamento é feito no profissional ligado ao login dele

### Requirement: Concluir exige forma de pagamento

Marcar como atendido MUST passar por `complete_appointment` com uma forma entre `dinheiro`, `pix`,
`debito`, `credito` e `plano`. O banco MUST congelar em `appointment_costs` o valor cobrado (zero
quando `plano`), a taxa da forma e a comissão do profissional. Atendimento cancelado ou com falta
MUST NOT ser concluído. Depois de concluído, só Dono ou Gerente MUST poder corrigir a forma.

#### Scenario: Tentar concluir sem forma

- **WHEN** a ação de status recebe `completed`
- **THEN** é recusada com "Escolha a forma de pagamento para marcar como atendido."

#### Scenario: Pago pelo plano do clube

- **WHEN** o atendimento é concluído com `plano`
- **THEN** o valor cobrado registrado é zero, porque a receita entra pela mensalidade

### Requirement: Agendamento pelo balcão

Criar agendamento no painel MUST validar nome, telefone (10 a 13 dígitos), data, horário,
profissional ativo que faz o serviço, e gravar com o preço de tabela e fim = início + duração.
Horário sobreposto MUST ser recusado com "Esse horário já está ocupado."

#### Scenario: Profissional que não faz o serviço

- **WHEN** o serviço escolhido não está entre os do profissional
- **THEN** o campo de serviço mostra que o profissional não faz este serviço

### Requirement: Grade semanal

Dono e Gerente MUST poder salvar a grade semanal de um profissional, um intervalo por dia marcado,
com início e fim em `HH:MM` e fim depois do início. Os demais papéis só visualizam.

#### Scenario: Fim antes do início

- **WHEN** um dia tem fim menor ou igual ao início
- **THEN** aquele dia mostra "O fim precisa ser depois do início." e nada é salvo
