# painel-agenda Specification

## Purpose
Agenda do dia no painel da equipe (`/painel/<slug>`): lista de atendimentos,
agendamento pelo balcão, mudança de status e conclusão com forma de pagamento.
Documentado em 01/01/2027 a partir de `src/app/painel/[slug]/page.tsx`,
`src/app/painel/actions.ts` e `supabase/migrations/20261219120000_custos.sql`.

## Requirements

### Requirement: Agenda do dia por papel
A agenda SHALL listar os atendimentos do dia em Brasília; Dono e Gerente podem filtrar
por profissional, e o Barbeiro MUST ver apenas os próprios atendimentos (ou aqueles em
que ele é o cliente).

#### Scenario: Barbeiro abre a agenda
- **WHEN** um barbeiro abre a agenda do dia
- **THEN** vê só os atendimentos ligados ao profissional dele

### Requirement: Agendamento pelo balcão
A equipe SHALL poder criar atendimento com nome (mín. 2), telefone (10 a 13 dígitos),
data, horário, profissional e serviço; o profissional MUST fazer o serviço. O Barbeiro
agenda só para si, qualquer que seja o profissional enviado. O preço gravado é o de
tabela do serviço. Sobreposição no mesmo profissional MUST ser recusada com "Esse
horário já está ocupado."

#### Scenario: Barbeiro agenda para colega
- **WHEN** um barbeiro envia o formulário com outro profissional
- **THEN** o atendimento é criado no profissional do próprio barbeiro

### Requirement: Conclusão exige forma de pagamento
Marcar como atendido MUST passar por `complete_appointment`, com forma `dinheiro`,
`pix`, `debito`, `credito` ou `plano`. O sistema grava em `appointment_costs` o valor
cobrado (zero para `plano`), a taxa da forma e a comissão do profissional, conforme as
regras de custos. Atendimento cancelado ou com falta MUST NOT ser concluído. Só Dono
ou Gerente corrige a forma de pagamento de atendimento já concluído. Os demais status
(`pending`, `confirmed`, `canceled`, `no_show`) mudam por ação própria.

#### Scenario: Tentar concluir sem forma
- **WHEN** alguém envia o status `completed` pela ação de status
- **THEN** recebe "Escolha a forma de pagamento para marcar como atendido."

#### Scenario: Concluir no plano do clube
- **WHEN** o atendimento é concluído com forma `plano`
- **THEN** o valor cobrado registrado é zero e o status vira `completed`
