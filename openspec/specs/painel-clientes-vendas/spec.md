# Painel: clientes, produtos e vendas

## Purpose

Manter o cadastro de clientes e planos lançados no balcão, o catálogo de produtos e as vendas do
dia. Documentado em 19/12/2026 a partir do código (commit c04604a).

## Requirements

### Requirement: Cadastro de clientes

Dono e gerente SHALL cadastrar clientes com nome e ao menos telefone ou CPF válido. Telefone e CPF
MUST ser únicos por barbearia. Cliente não é apagado, só desativado.

#### Scenario: Telefone repetido

- **WHEN** o telefone já é de outro cliente da barbearia
- **THEN** aparece "Já há cliente com este telefone."

### Requirement: Dados pessoais por papel

O dono SHALL ver telefone e CPF completos; o gerente SHALL ver telefone completo e CPF mascarado; o
barbeiro MUST ver os dois mascarados, vindos já mascarados do banco.

#### Scenario: Gerente salva sem mexer no CPF

- **WHEN** o gerente salva o cliente com o CPF ainda mascarado
- **THEN** o CPF gravado é mantido

### Requirement: Busca e filtro de clientes

Dono e gerente SHALL buscar por nome, telefone ou CPF; barbeiro SHALL buscar só por nome. Todos
podem filtrar quem está no clube.

#### Scenario: Filtro do clube

- **WHEN** o filtro "No clube" é escolhido
- **THEN** só aparecem clientes com plano do balcão ativo

### Requirement: Plano lançado no balcão

Dono e gerente SHALL colocar o cliente em um plano com validade, gerando a carteirinha, trocar plano
e validade e tirar do clube. Cada cliente MUST ter no máximo um plano ativo. A validade é
informativa: o plano só deixa de valer quando é cancelado.

#### Scenario: Cliente entra no clube

- **WHEN** o gerente escolhe um plano para o cliente
- **THEN** a carteirinha é criada e o plano passa a valer no agendamento do site pelo celular

#### Scenario: Tirar do clube

- **WHEN** o gerente usa "Tirar do clube"
- **THEN** o plano fica cancelado e o cadastro do cliente continua

### Requirement: Produtos e estoque

Dono e gerente SHALL manter produtos com nome, descrição, preço, estoque e situação. Estoque vazio
significa sem controle.

#### Scenario: Produto sem controle de estoque

- **WHEN** o estoque é deixado vazio
- **THEN** a venda do produto não é limitada por quantidade

### Requirement: Registro de venda

A venda SHALL ter ao menos um produto e forma de pagamento (Pix, dinheiro, débito ou crédito), com
cliente opcional. Preço e nome MUST vir do banco e ficar congelados na venda, e o estoque controlado
é baixado na mesma operação. O barbeiro MUST vender só em nome próprio.

#### Scenario: Duplo clique

- **WHEN** o mesmo formulário é enviado duas vezes
- **THEN** só uma venda é registrada

#### Scenario: Estoque insuficiente

- **WHEN** a quantidade passa do estoque controlado
- **THEN** a venda inteira é recusada com o nome do produto

#### Scenario: Barbeiro sem profissional ligado

- **WHEN** o login de barbeiro não está ligado a um profissional da agenda
- **THEN** o botão "Nova venda" não aparece e o envio é recusado

### Requirement: Vendas do dia

A tela SHALL listar as vendas do dia escolhido e somar só as concluídas. O barbeiro MUST ver só as
próprias vendas.

#### Scenario: Venda cancelada no total

- **WHEN** há uma venda cancelada no dia
- **THEN** ela aparece marcada como cancelada e não entra no total

### Requirement: Cancelamento de venda

Dono e gerente SHALL cancelar uma venda, devolvendo ao estoque os itens controlados. Cancelar de novo
MUST NOT devolver estoque outra vez.

#### Scenario: Cancelamento

- **WHEN** o gerente cancela uma venda concluída
- **THEN** a venda fica cancelada e o estoque controlado volta
