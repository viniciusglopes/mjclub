# painel-custos

> Criada em 31/12/2026 a partir do código da branch claude/mjclub-saas-poc-vo6dg9 (HEAD 10b2916, ES-0342).
> Código: `src/app/painel/[slug]/custos/page.tsx`, `src/lib/painel/custos.ts`,
> `src/app/painel/actions.ts`, migration `20261219120000_custos.sql`.

## Purpose

Tela de Custos do painel (`/painel/<slug>/custos`, só dono e gerente): custo e lucro por
atendimento, ponto de equilíbrio, despesas, contas fixas, mensalidades recebidas e regras de
taxa e comissão.

## Requirements

### Requirement: Acesso restrito a dono e gerente
A tela e as tabelas de custos SHALL ser acessíveis só a dono e gerente; o barbeiro é redirecionado
para a agenda. Taxa e comissão de atendimentos e mensalidades MUST ser gravadas só pelas funções
do banco, ficando congeladas no registro.

#### Scenario: Barbeiro abre Custos
- **WHEN** um barbeiro acessa `/painel/<slug>/custos`
- **THEN** é redirecionado para a agenda

### Requirement: Resumo do mês
O resumo SHALL somar receita de serviços (o que foi cobrado; "plano" cobra zero) e de mensalidades,
taxas, comissões, produtos de bancada e despesas fixas (despesas fora a bancada mais contas fixas
ainda não pagas do mês) e dividir por atendimento: ticket, taxa, comissão, bancada, despesas,
custo, lucro e contribuição. O ponto de equilíbrio SHALL ser `ceil(fixos × atendimentos /
contribuição)` por mês e esse valor dividido pelos dias trabalhados por dia, e MUST ficar vazio
quando não há atendimento ou a contribuição não é positiva. Atendimentos concluídos sem forma de
pagamento SHALL entrar pelo preço de tabela, sem taxa, e ser contados à parte.

#### Scenario: Contribuição negativa
- **WHEN** taxas, comissões e bancada superam a receita do mês
- **THEN** o ponto de equilíbrio não é mostrado

### Requirement: Despesas e contas fixas
Dono e gerente SHALL lançar despesa com valor positivo, forma (Pix, dinheiro, débito, crédito),
data não futura, descrição e categoria da lista fixa, e cadastrar contas fixas com dia de
vencimento de 1 a 31. Pagar conta fixa MUST usar data dentro do mês da conta, e a mesma conta não
é paga duas vezes no mesmo mês. Conta cadastrada depois não pesa em mês passado. Cancelar despesa
registra quem cancelou.

#### Scenario: Pagar conta fixa com data de outro mês
- **WHEN** o gerente paga a conta de um mês com data fora dele
- **THEN** a ação pede uma data do mês da conta

### Requirement: Mensalidades recebidas
Dono e gerente SHALL registrar o recebimento da mensalidade de um plano do balcão por mês (não
futuro), com valor, forma, data e profissional opcional; MUST haver no máximo um recebimento não
cancelado por assinatura e mês.

#### Scenario: Segundo recebimento no mês
- **WHEN** já existe recebimento ativo da assinatura naquele mês
- **THEN** o banco recusa o novo registro

### Requirement: Regras de taxa e comissão
Dono e gerente SHALL salvar taxa por forma de pagamento e comissão por profissional (0 a 100, até
2 casas), comissão sobre o líquido ou o bruto e dias trabalhados (1 a 31). Salvar MUST recalcular
só os registros do mês corrente em Brasília; meses anteriores ficam como estavam.

#### Scenario: Mudança de taxa
- **WHEN** o dono altera a taxa do crédito
- **THEN** os atendimentos e mensalidades do mês atual são recalculados e os de meses anteriores não mudam
