# painel-custos

> Criado em 24/12/2026 a partir do código da branch claude/mjclub-saas-poc-vo6dg9 (commit f16f708, ES-0342).

## Purpose

Tela de Custos do painel (`/painel/<slug>/custos`): despesas, contas fixas, mensalidades do clube recebidas, regras de taxa e comissão, e resumo do mês com custo e lucro por atendimento e ponto de equilíbrio. Código em `src/lib/painel/custos.ts`, `src/app/painel/actions.ts` e migration `20261219120000_custos.sql`.

## Requirements

### Requirement: Acesso restrito a dono e gerente
A tela e todas as ações de custos MUST ser só de dono e gerente; barbeiro é redirecionado para a agenda.

#### Scenario: Gerente registra despesa
- **WHEN** um gerente envia uma despesa válida
- **THEN** a despesa é gravada no mês da data

### Requirement: Despesas e contas fixas
Despesa SHALL ter descrição, categoria da lista fixa (ex.: Aluguel, Energia, Produtos de bancada, Outros), valor maior que zero, forma (pix, dinheiro, débito ou crédito) e data que não esteja no futuro. Conta fixa tem nome, categoria, valor e dia de vencimento de 1 a 31; pagá-la gera despesa com data dentro do mês escolhido, e o banco MUST recusar pagar a mesma conta duas vezes no mês. Cancelar despesa passa por `cancel_expense`.

#### Scenario: Conta fixa paga com data de outro mês
- **WHEN** a data informada não pertence ao mês da conta
- **THEN** o campo pede "Use uma data de <mês>."

#### Scenario: Conta paga duas vezes
- **WHEN** a mesma conta fixa é paga de novo no mesmo mês
- **THEN** recebe "Esta conta já foi paga neste mês."

### Requirement: Mensalidades do clube
O recebimento de mensalidade SHALL ser registrado por assinatura e mês (não futuro), com valor, forma, data e profissional opcional, pela função `receive_membership_payment`; o banco MUST aceitar só um recebimento por assinatura por mês.

#### Scenario: Mensalidade repetida
- **WHEN** a mesma assinatura recebe de novo no mesmo mês
- **THEN** recebe "Esta mensalidade já foi recebida neste mês."

### Requirement: Regras de taxa e comissão
Dono e gerente SHALL definir taxa percentual por forma de pagamento, comissão percentual por profissional (0 a 100, até 2 casas), se a comissão incide sobre o valor líquido da taxa e os dias de trabalho no mês (1 a 31; padrão 26). Salvar recalcula o mês atual.

#### Scenario: Comissão sobre o líquido
- **WHEN** a comissão incide sobre o líquido e o atendimento de 100,00 no crédito tem taxa de 3,00
- **THEN** a comissão é calculada sobre 97,00

### Requirement: Resumo do mês
O resumo SHALL somar atendimentos concluídos (os sem forma registrada usam o preço da tabela, taxa zero e são contados à parte), receita de mensalidades, produtos de bancada, demais despesas do mês (fora a bancada) mais contas fixas ainda não pagas, e calcular por atendimento: ticket, taxa, comissão, bancada, despesas, custo, lucro e contribuição. O ponto de equilíbrio (por mês e por dia útil) MUST ser nulo quando o atendimento não deixa sobra.

#### Scenario: Mês sem atendimento
- **WHEN** não há atendimento concluído no mês
- **THEN** os valores por atendimento ficam nulos
