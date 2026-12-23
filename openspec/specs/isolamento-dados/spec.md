# Isolamento entre barbearias

## Purpose

Garantir que os dados de uma barbearia nunca apareçam nem sejam alterados por outra, pelo site, pelo painel ou por acesso direto ao banco. Atualizado em 20/12/2026 a partir do commit f16f708 (tabelas de custos).

## Requirements

### Requirement: Escopo por barbearia
As tabelas com dados de uma barbearia SHALL ter `tenant_id` e RLS ligada. Não têm `tenant_id`: `staff_services` e `partner_users`, que herdam a barbearia do profissional e do parceiro, e `profiles` e `leads_barbearias`, que são da plataforma; todas também têm RLS. No site público a barbearia MUST sair do slug a cada requisição, nunca de um id vindo do formulário.

#### Scenario: Formulário adulterado
- **WHEN** o pedido público traz serviço ou profissional de outra barbearia
- **THEN** o agendamento é recusado

### Requirement: Referências da mesma barbearia
O banco SHALL recusar, por trigger, registros que apontem para profissional, serviço, plano, cliente, oferta, conta fixa ou atendimento de outra barbearia, inclusive com service role.

#### Scenario: Conta fixa de outra barbearia
- **WHEN** uma despesa aponta para conta fixa de outra barbearia
- **THEN** o banco recusa com erro de integridade

### Requirement: Painel com a sessão do usuário
As consultas do painel SHALL usar a sessão de quem está conectado, para a RLS valer. A service role MUST ser usada no painel só para procurar perfil por e-mail, criar login e redefinir senha, depois de conferir que o pedido é do dono.

#### Scenario: Alteração barrada pela RLS
- **WHEN** a RLS não deixa alterar a linha
- **THEN** o painel informa falta de permissão em vez de simular sucesso

### Requirement: Funções com permissão própria
As funções `complete_appointment`, `receive_membership_payment`, `cancel_membership_payment`, `cancel_expense`, `save_finance_settings`, `register_sale` e `cancel_sale` SHALL conferir barbearia e papel dentro do banco. Visitantes MUST não ter permissão de execução.

#### Scenario: Dono de outra barbearia
- **WHEN** o dono de uma barbearia chama a função com registro de outra
- **THEN** o banco recusa
