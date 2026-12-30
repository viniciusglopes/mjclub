# painel-vendas-clientes

> Documentado em 28/12/2026 a partir do commit 10b2916.
> Código: `src/app/painel/actions.ts`, `src/app/painel/[slug]/{vendas,clientes}/`, `supabase/migrations/20261030120200_f2_produtos_vendas_clientes.sql`.

## Purpose

Venda de produtos no balcão e cadastro de clientes finais da barbearia (sem login), incluindo o plano do clube lançado pela barbearia.

## Requirements

### Requirement: Registro de venda

Qualquer papel SHALL registrar venda com forma de pagamento (dinheiro, pix, débito ou crédito), ao menos um item (produto e quantidade de 1 a 999) e um `request_id` UUID. Preço e nome vêm do banco, e a função `register_sale` baixa o estoque e recusa produto inativo ou de outra barbearia e estoque insuficiente. O barbeiro só registra venda em nome próprio.

#### Scenario: Estoque insuficiente
- **WHEN** a quantidade pedida passa do estoque controlado do produto
- **THEN** a venda é recusada com "Estoque insuficiente de <produto>."

#### Scenario: Barbeiro sem profissional ligado
- **WHEN** um barbeiro cujo login não está ligado a um profissional tenta vender
- **THEN** recebe "Seu login não está ligado a um profissional da agenda."

### Requirement: Cancelamento de venda

Só dono e gerente SHALL cancelar venda; venda não é apagada.

#### Scenario: Gerente cancela
- **WHEN** o gerente cancela uma venda
- **THEN** a venda fica cancelada e continua no histórico

### Requirement: Cadastro de clientes

Dono e gerente SHALL cadastrar cliente com nome e ao menos telefone ou CPF (CPF com dígitos verificadores válidos), sem duplicar telefone ou CPF na mesma barbearia. O barbeiro lê só pela visão mascarada (`customers_masked`). Quando o gerente edita sem mexer no CPF mascarado, o CPF gravado é mantido.

#### Scenario: Telefone repetido
- **WHEN** o telefone já pertence a outro cliente da barbearia
- **THEN** o campo mostra "Já há cliente com este telefone."

### Requirement: Plano de balcão

Ao salvar cliente com plano, o sistema SHALL criar a assinatura de balcão com carteirinha `<SIGLA>-XXXX-XXX` e validade opcional (fim do dia em Brasília), ou atualizar a existente. O cliente só pode ter uma assinatura ativa; cancelar é feito por dono ou gerente.

#### Scenario: Segunda assinatura ativa
- **WHEN** a equipe tenta pôr no clube um cliente que já tem plano ativo
- **THEN** recebe "Este cliente já está no clube."
