# Agenda do painel

## Purpose

Permitir que a equipe veja os atendimentos do dia, marque novos horários e registre o resultado de cada atendimento, incluindo como o cliente pagou. Atualizado em 20/12/2026 a partir do commit f16f708 (ES-0342).

## Requirements

### Requirement: Agenda do dia por papel
A página `/painel/<slug>` SHALL listar os atendimentos de um dia no horário de Brasília. Dono e gerente veem toda a equipe e podem filtrar por profissional. O barbeiro MUST ver apenas os próprios atendimentos, pela RLS.

#### Scenario: Barbeiro abre a agenda
- **WHEN** um barbeiro abre a agenda
- **THEN** ele vê só os atendimentos dele, com o telefone do cliente mascarado e sem atalho de WhatsApp

#### Scenario: Gerente abre a agenda
- **WHEN** um gerente abre a agenda
- **THEN** ele vê todos os profissionais, o telefone completo e o atalho de WhatsApp

### Requirement: Novo agendamento pela equipe
A equipe SHALL criar agendamento com nome, telefone com DDD, serviço, profissional, data e horário. O fim é calculado pela duração do serviço, o preço é o da tabela no momento e a criação MUST exigir que o profissional faça o serviço.

#### Scenario: Barbeiro agenda
- **WHEN** um barbeiro cria um agendamento
- **THEN** o profissional é sempre ele, mesmo que o formulário traga outro

#### Scenario: Horário ocupado
- **WHEN** o período cruza outro atendimento pendente ou confirmado do mesmo profissional
- **THEN** o banco recusa e a tela mostra "Esse horário já está ocupado."

### Requirement: Concluir registra a forma de pagamento
Marcar um atendimento como atendido no painel SHALL exigir a forma de pagamento: Pix, dinheiro, débito, crédito ou plano do clube. A função `complete_appointment` MUST gravar status, valor cobrado, taxa e comissão na mesma transação.

#### Scenario: Concluir com forma comum
- **WHEN** o próprio barbeiro, o gerente ou o dono escolhe uma forma de pagamento
- **THEN** o atendimento fica Atendido, com o preço do agendamento como valor cobrado e taxa e comissão calculadas pelos Ajustes vigentes

#### Scenario: Concluir pelo plano do clube
- **WHEN** a forma escolhida é plano do clube
- **THEN** valor cobrado, taxa e comissão ficam em zero, porque a mensalidade já entrou no caixa

#### Scenario: Tentativa de concluir sem forma
- **WHEN** a ação de mudar status recebe `completed`
- **THEN** ela recusa com "Escolha a forma de pagamento para marcar como atendido."

#### Scenario: Atendimento cancelado ou com falta
- **WHEN** alguém tenta concluir um atendimento cancelado ou em que o cliente não veio
- **THEN** o banco recusa

#### Scenario: Pedido repetido
- **WHEN** o mesmo atendimento é concluído de novo com a mesma forma
- **THEN** nada muda nos valores congelados

### Requirement: Correção da forma de pagamento
Somente dono e gerente SHALL ver e corrigir a forma de pagamento de um atendimento já concluído. Ao corrigir, taxa e comissão são recalculadas pelos Ajustes vigentes.

#### Scenario: Barbeiro tenta trocar a forma
- **WHEN** um barbeiro pede outra forma para um atendimento já concluído com forma registrada
- **THEN** o banco recusa com "Só dono ou gerente corrige a forma de pagamento."

### Requirement: Falta e cancelamento
A equipe SHALL marcar atendimentos pendentes ou confirmados como "Não veio" ou "Cancelar". O barbeiro MUST alterar apenas status e observação dos próprios atendimentos.

#### Scenario: Cancelar atendimento
- **WHEN** um atendimento é cancelado
- **THEN** ele sai da contagem do dia e o horário volta a ficar livre
