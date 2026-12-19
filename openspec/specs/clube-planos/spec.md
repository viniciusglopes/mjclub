# Planos do clube

## Purpose

Apresentar os planos de cada barbearia, ativar assinaturas pelo site e definir a regra de preço de
membro. Documentado em 19/12/2026 a partir do código (commit c04604a).

## Requirements

### Requirement: Vitrine de planos

`/<slug>/clube` SHALL listar os planos ativos da barbearia com preço, descrição e itens inclusos,
marcando o plano em destaque como "Mais escolhido".

#### Scenario: Barbearia sem planos

- **WHEN** não há plano ativo
- **THEN** a página avisa que os planos ainda não foram publicados

### Requirement: Assinatura sem cobrança

A assinatura pelo site SHALL pedir nome e celular e nascer ativa, com carteirinha e validade de 30
dias. Nenhuma cobrança é feita e a página MUST dizer isso. Plano inativo ou de outra barbearia MUST
ser recusado.

#### Scenario: Assinatura na MJ

- **WHEN** a pessoa ativa um plano da MJ com dados válidos
- **THEN** a sessão de membro é aberta e ela vai para `/minha-conta` com as boas-vindas

#### Scenario: Assinatura em outra barbearia

- **WHEN** o plano é de barbearia que não é a MJ
- **THEN** a confirmação aparece na própria página do clube, sem abrir sessão

#### Scenario: Celular que já tem assinatura ativa

- **WHEN** o celular informado já tem assinatura online ativa na barbearia
- **THEN** o plano é trocado e a mesma carteirinha é mantida

### Requirement: Formulário preenchido para cliente com sessão

Na MJ, o formulário de assinatura SHALL vir com nome e celular do cliente com sessão
(commit c04604a).

#### Scenario: Cliente escolhe um plano

- **WHEN** um cliente com sessão abre um plano da MJ
- **THEN** nome e celular já estão preenchidos e podem ser alterados

### Requirement: Regra única de preço de membro

Com plano, o preço SHALL ser o valor fixo de membro do serviço, quando houver, ou a tabela menos o
percentual do plano. O resultado MUST NOT passar da tabela. Sem plano vale a tabela.

#### Scenario: Preço fixo maior que a tabela

- **WHEN** o preço fixo de membro é maior que o preço de tabela
- **THEN** o cliente paga o preço de tabela

### Requirement: Cota do plano não é controlada

O sistema SHALL apenas exibir as quantidades inclusas no plano, como cortes por mês, e MUST NOT
debitar ou bloquear uso por cota. O controle é feito na barbearia.

#### Scenario: Segundo uso no mês

- **WHEN** o cliente agenda de novo um serviço incluso no plano
- **THEN** o agendamento segue a regra de preço normal, sem consultar saldo

### Requirement: Origem da assinatura

O sistema SHALL manter separadas a assinatura feita no site (`memberships`) e a lançada no balcão
(`customer_memberships`). As duas dão preço de membro; só a do site gera código de resgate. A
assinatura feita no site não aparece na tela de clientes do painel.

#### Scenario: Cliente com as duas

- **WHEN** o celular tem assinatura online ativa e plano do balcão
- **THEN** a assinatura online é usada no preço e na carteirinha

### Requirement: Código da carteirinha

Cada assinatura SHALL receber um código único com a sigla da barbearia e caracteres sem ambiguidade
(sem 0, O, 1, I e L). Mudar o nome da barbearia MUST NOT invalidar códigos já emitidos.

#### Scenario: Nova carteirinha da MJ

- **WHEN** uma assinatura é criada na MJ Barbearia
- **THEN** o código tem o formato `MJ-XXXX-XXX`
