# painel-vendas-produtos Specification

## Purpose
Produtos com estoque opcional e registro de vendas no balcão. Documentado em
01/01/2027 a partir de `src/app/painel/actions.ts` e
`supabase/migrations/20261030120200_f2_produtos_vendas_clientes.sql`.

## Requirements

### Requirement: Cadastro de produtos
Dono e Gerente SHALL cadastrar produtos com nome, descrição, preço e estoque; estoque
vazio significa "sem controle" e, quando informado, MUST ser inteiro não negativo.

#### Scenario: Produto sem controle de estoque
- **WHEN** o estoque é deixado em branco
- **THEN** o produto é salvo sem controle e nunca bloqueia venda por estoque

### Requirement: Registro de venda idempotente
Qualquer papel SHALL registrar venda com forma (`dinheiro`, `pix`, `debito`,
`credito`), ao menos um item (quantidade 1 a 999), cliente opcional e um `request_id`.
O mesmo `request_id` na mesma barbearia MUST NOT gerar segunda venda. O Barbeiro vende
só em nome próprio e precisa estar ligado a um profissional. Produto de outra
barbearia ou inativo MUST ser recusado.

#### Scenario: Envio repetido
- **WHEN** o mesmo formulário é enviado duas vezes com o mesmo `request_id`
- **THEN** só uma venda existe

### Requirement: Baixa e devolução de estoque
A venda SHALL baixar o estoque dos produtos controlados e MUST ser recusada com
"Estoque insuficiente de <produto>." quando faltar. O cancelamento (Dono e Gerente)
SHALL devolver as quantidades ao estoque.

#### Scenario: Estoque insuficiente
- **WHEN** a quantidade vendida é maior que o estoque
- **THEN** a venda inteira é recusada

#### Scenario: Cancelar venda
- **WHEN** o gerente cancela uma venda
- **THEN** as quantidades voltam ao estoque dos produtos controlados
