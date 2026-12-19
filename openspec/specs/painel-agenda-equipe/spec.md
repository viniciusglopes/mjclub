# Painel: agenda, equipe e dados da barbearia

## Purpose

Permitir que a equipe opere a agenda e que dono e gerente mantenham serviços, profissionais,
horários, dados e fotos da barbearia. Documentado em 19/12/2026 a partir do código (commit c04604a).

## Requirements

### Requirement: Agenda do dia

A agenda SHALL mostrar os atendimentos de um dia, com navegação por data. Dono e gerente SHALL poder
filtrar por profissional; barbeiro MUST ver só os próprios atendimentos, com o telefone mascarado.

#### Scenario: Barbeiro abre a agenda

- **WHEN** um barbeiro abre a agenda
- **THEN** vê os atendimentos dele, sem filtro de profissional e sem atalho de WhatsApp

### Requirement: Situação do atendimento

Atendimentos aguardando ou confirmados SHALL poder ser marcados como atendido, não veio ou
cancelado. No banco, o barbeiro MUST poder alterar somente situação e observação.

#### Scenario: Cancelar libera o horário

- **WHEN** um atendimento é cancelado
- **THEN** o horário volta a ser oferecido no site

### Requirement: Agendamento pelo painel

A equipe SHALL poder agendar com cliente, telefone, serviço, profissional, data e horário. O
barbeiro MUST agendar somente para si. O valor gravado é o de tabela, sem desconto do clube, e o
horário não é conferido com a grade semanal; a sobreposição é recusada pelo banco.

#### Scenario: Horário ocupado

- **WHEN** o horário colide com outro atendimento ativo do profissional
- **THEN** aparece "Esse horário já está ocupado." no campo do horário

#### Scenario: Profissional não faz o serviço

- **WHEN** o profissional escolhido não faz o serviço
- **THEN** o agendamento é recusado com o aviso no campo

### Requirement: Cadastro de serviços

Dono e gerente SHALL criar e editar serviços com nome, descrição, duração de 1 a 600 minutos, preço,
preço de membro opcional e situação. Serviço inativo sai do site e não há exclusão.

#### Scenario: Serviço desativado

- **WHEN** o gerente desmarca "Disponível para agendar"
- **THEN** o serviço deixa de aparecer no site e fica no filtro "Inativos"

### Requirement: Profissionais da agenda

Dono e gerente SHALL criar e editar profissionais com nome, apelido, apresentação, serviços que faz
e se aparece na agenda. Um profissional pode existir sem login.

#### Scenario: Profissional inativo

- **WHEN** "Aparece na agenda" é desmarcado
- **THEN** o profissional deixa de aparecer no site e nos filtros da agenda

### Requirement: Grade semanal

Dono e gerente SHALL definir um período por dia da semana para cada profissional, com fim depois do
início. Salvar SHALL substituir a grade inteira de uma vez. O barbeiro SHALL ver a própria grade só
para leitura.

#### Scenario: Dia com dois períodos no banco

- **WHEN** existem dois períodos no mesmo dia
- **THEN** a tela mostra do início do primeiro ao fim do último, e salvar grava esse período único

### Requirement: Dados e cor da barbearia

Dono e gerente SHALL editar nome, frase, WhatsApp, endereço e cor. A cor MUST ter contraste mínimo de
4,5 com o fundo escuro. Slug e situação da barbearia MUST NOT ser alteráveis pelo painel.

#### Scenario: Cor escura

- **WHEN** a cor escolhida não dá leitura
- **THEN** a gravação é recusada com aviso para escolher uma mais clara

### Requirement: Fotos da barbearia

Dono e gerente SHALL enviar até 12 fotos ativas em JPG, PNG ou WebP, de até 3 MB, com o formato
conferido pelo conteúdo. "Tirar do site" SHALL só desativar a foto.

#### Scenario: Arquivo com tipo falso

- **WHEN** o arquivo não é uma imagem JPG, PNG ou WebP de verdade
- **THEN** o envio é recusado

### Requirement: Erros junto ao campo

O painel SHALL mostrar erros ao lado do campo, manter o que foi digitado e MUST NOT exibir mensagem
técnica do banco.

#### Scenario: Erro inesperado do banco

- **WHEN** o banco devolve um erro não previsto
- **THEN** a pessoa vê "Não foi possível salvar. Tente de novo em instantes." e o detalhe vai para o log
