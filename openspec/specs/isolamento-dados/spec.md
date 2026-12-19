# Isolamento e proteção dos dados

## Purpose

Garantir no banco que cada barbearia e cada papel só acessem o que lhes cabe. Documentado em
19/12/2026 a partir das migrations do repositório; a aplicação delas no banco de produção não foi
conferida por esta documentação.

## Requirements

### Requirement: RLS em todas as tabelas de negócio

Toda tabela de negócio MUST ter RLS ligada. O visitante SHALL ler só a vitrine, como barbearias,
serviços, equipe, grade, planos, parceiros, ofertas e fotos ativas.

#### Scenario: Visitante consulta clientes

- **WHEN** a chave pública consulta clientes, produtos ou vendas
- **THEN** o acesso é negado

### Requirement: Duas formas de acesso ao banco

O site público e as áreas antigas SHALL usar a service role só no servidor, filtrando pela
barbearia. O painel SHALL usar a sessão do usuário, sujeita à RLS, e a service role MUST ficar
restrita a procurar perfil por e-mail, criar login e gerar nova senha, depois de conferir que quem
pediu é dono.

#### Scenario: Alteração barrada pela RLS

- **WHEN** uma alteração no painel não atinge nenhuma linha por causa da RLS
- **THEN** a pessoa vê "Seu acesso não permite esta ação."

### Requirement: Papéis valendo no banco

As policies SHALL limitar o barbeiro aos próprios atendimentos e vendas e impedir que altere
serviços, equipe, grade, planos e dados da barbearia. Acesso desativado MUST perder o direito de
equipe imediatamente.

#### Scenario: Acesso desativado

- **WHEN** o dono desativa o acesso de uma pessoa
- **THEN** as consultas dela deixam de passar como equipe da barbearia

### Requirement: Sem dado cruzado entre barbearias

O banco MUST recusar registros que liguem profissional, serviço, plano, cliente, parceiro ou oferta
de barbearias diferentes, inclusive quando a gravação usa a service role.

#### Scenario: Profissional de outra barbearia

- **WHEN** um agendamento aponta para profissional de outra barbearia
- **THEN** a gravação é recusada

### Requirement: Máscara antes de sair do banco

A visão `customers_masked` SHALL entregar telefone e CPF já mascarados e só de barbearias em que o
usuário é da equipe ativa.

#### Scenario: Barbeiro lista clientes

- **WHEN** um barbeiro lista clientes
- **THEN** o telefone e o CPF completos não saem do banco
