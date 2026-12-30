# painel-custos

> Documentado em 28/12/2026 a partir do commit 10b2916 (entrega ES-0342).
> Código: `src/app/painel/[slug]/custos/page.tsx`, `src/lib/painel/custos.ts`, `src/app/painel/actions.ts`, `supabase/migrations/20261219120000_custos.sql`.

## Purpose

Tela de Custos do painel, só para dono e gerente: regras de taxa e comissão, despesas avulsas e contas fixas, mensalidades do clube recebidas e o resumo do mês (custo e lucro por atendimento, lucro por serviço e ponto de equilíbrio).

## Requirements

### Requirement: Acesso restrito

As tabelas de custos (`finance_settings`, `staff_commissions`, `expenses`, `recurring_expenses`, `membership_payments`, `appointment_costs`) SHALL ser lidas só por dono e gerente; taxa e comissão congeladas só são gravadas pelas funções do banco.

#### Scenario: Barbeiro
- **WHEN** um barbeiro tenta abrir Custos
- **THEN** é redirecionado para a agenda e a RLS não lhe devolve linhas

### Requirement: Regras de taxa e comissão

Dono e gerente SHALL definir a taxa por forma (dinheiro, Pix, débito, crédito; 0 a 100 com até 2 casas), a comissão por profissional, se a comissão incide sobre o valor líquido da taxa e os dias trabalhados no mês (1 a 31; padrão 26). Salvar as regras MUST recalcular só o mês corrente (Brasília); meses anteriores ficam como estavam.

#### Scenario: Mudança de taxa
- **WHEN** o gerente altera a taxa do crédito
- **THEN** os atendimentos e mensalidades do mês atual são recalculados e os meses passados não mudam

### Requirement: Despesas e contas fixas

Despesa avulsa SHALL ter descrição, categoria da lista fixa, valor positivo, forma e data não futura. Conta fixa tem nome, categoria, valor e dia de vencimento (1 a 31); pagá-la exige data dentro do mês de referência e a mesma conta não é paga duas vezes no mês. Cancelar despesa é pela função, que registra quem cancelou.

#### Scenario: Conta fixa paga duas vezes
- **WHEN** alguém paga de novo a mesma conta fixa no mesmo mês
- **THEN** recebe "Esta conta já foi paga neste mês."

### Requirement: Mensalidades recebidas

Dono e gerente SHALL registrar o recebimento da mensalidade de um plano de balcão por mês (não futuro), com valor, forma, data e profissional opcional; uma por assinatura por mês, e pode ser cancelada.

#### Scenario: Mensalidade repetida
- **WHEN** a mensalidade do mesmo mês é recebida de novo
- **THEN** recebe "Esta mensalidade já foi recebida neste mês."

### Requirement: Resumo do mês

O resumo SHALL somar em centavos inteiros: receita de serviços e de mensalidades, taxas, comissões, produtos de bancada e despesas fixas (incluindo contas fixas ainda não pagas do mês, exceto as cadastradas depois do mês). A divisão por atendimento fica no fim. Atendimento concluído sem forma registrada entra pelo preço de tabela, sem taxa, e é contado como "sem forma". O ponto de equilíbrio (atendimentos no mês e por dia trabalhado) só existe quando cada atendimento deixa contribuição positiva. Atendimento pago como "Plano do clube" é congelado com valor cobrado zero (logo sem taxa e sem comissão), pois a receita já entrou pela mensalidade.

#### Scenario: Contribuição negativa
- **WHEN** taxas, comissões e bancada superam a receita do mês
- **THEN** o resumo não mostra ponto de equilíbrio

#### Scenario: Mês sem atendimento
- **WHEN** não há atendimento concluído no mês
- **THEN** os valores por atendimento ficam vazios e o lucro por serviço usa a média das taxas de Pix, débito e crédito
