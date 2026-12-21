# Produtos e vendas de balcão

## Purpose

Controlar os produtos da barbearia e registrar vendas de balcão com preço e estoque confiáveis. Documentado em 20/12/2026 a partir do código do commit f16f708.

## Requirements

### Requirement: Produtos
Dono e gerente SHALL criar e editar produtos com nome, descrição, preço, estoque e situação. Estoque vazio significa que o produto não tem controle de estoque.

#### Scenario: Produto desativado
- **WHEN** um produto é marcado como indisponível
- **THEN** ele deixa de ser oferecido na venda e fica no filtro Inativos

### Requirement: Registro de venda
A equipe SHALL registrar venda com um ou mais produtos, forma de pagamento (Pix, dinheiro, débito ou crédito) e cliente opcional. Nome e preço MUST vir do banco e ficar congelados na venda. A baixa de estoque ocorre na mesma transação.

#### Scenario: Estoque insuficiente
- **WHEN** a quantidade passa do estoque controlado
- **THEN** a venda inteira é recusada com o nome do produto

#### Scenario: Duplo envio
- **WHEN** o mesmo formulário é enviado duas vezes
- **THEN** só uma venda é gravada, pelo `request_id`

#### Scenario: Venda de barbeiro
- **WHEN** um barbeiro registra uma venda
- **THEN** ela fica no nome dele, e sem profissional ligado ao login ele não pode vender

### Requirement: Vendas do dia
A página de vendas SHALL listar as vendas do dia e o total das não canceladas. O barbeiro MUST ver só as próprias.

#### Scenario: Navegar por dia
- **WHEN** a pessoa escolhe outro dia
- **THEN** a lista e o total passam a ser daquele dia, no horário de Brasília

### Requirement: Cancelamento de venda
Somente dono e gerente SHALL cancelar venda. O cancelamento MUST devolver ao estoque as quantidades dos produtos controlados e guardar quem cancelou.

#### Scenario: Venda já cancelada
- **WHEN** o cancelamento é pedido de novo
- **THEN** nada muda e o estoque não é devolvido duas vezes
