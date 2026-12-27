# painel-custos

## Purpose

Tela de Custos do painel (`/painel/<slug>/custos`, só Dono e Gerente): custo e lucro por
atendimento, ponto de equilíbrio, despesas, contas fixas, mensalidades do clube e ajustes de taxa e
comissão. Documentado em 26/12/2026 a partir do commit f16f708 (ES-0342), conferido no código do
commit 10b2916 (`src/lib/painel/custos.ts`, `src/app/painel/actions.ts`,
migration `20261219120000_custos.sql`).

## Requirements

### Requirement: Acesso restrito a Dono e Gerente

Página e ações de custos MUST ser permitidas só a Dono e Gerente, na aplicação e no banco.

#### Scenario: Barbeiro tenta salvar despesa

- **WHEN** um barbeiro envia a ação de despesa
- **THEN** recebe "Seu acesso não permite esta ação."

### Requirement: Despesas, contas fixas e mensalidades

Despesa, pagamento de conta fixa e recebimento de mensalidade MUST ter valor positivo, forma
(`pix`, `dinheiro`, `debito`, `credito`) e data que não seja futura. Despesa MUST ter descrição e
uma das categorias fixas. O pagamento de conta fixa MUST usar data do próprio mês e MUST ser único
por conta e mês. Mensalidade MUST ser única por assinatura e mês e o mês não pode ser futuro.
Conta fixa tem dia de vencimento de 1 a 31.

#### Scenario: Pagar conta fixa com data de outro mês

- **WHEN** a data informada não pertence ao mês da conta
- **THEN** o campo data pede uma data daquele mês

#### Scenario: Segunda mensalidade no mesmo mês

- **WHEN** a mensalidade da assinatura já foi recebida no mês
- **THEN** recebe "Esta mensalidade já foi recebida neste mês."

### Requirement: Ajustes recalculam só o mês atual

Os ajustes MUST guardar taxa por forma (0 a 100, até 2 casas), se a comissão incide sobre o valor
líquido da taxa, dias de trabalho no mês (1 a 31) e comissão por profissional. Ao salvar, o banco
MUST recalcular taxa e comissão apenas dos atendimentos (exceto `plano`) e mensalidades do mês
corrente no horário de Brasília; meses anteriores ficam congelados.

#### Scenario: Mudar a taxa do crédito

- **WHEN** o Dono altera a taxa do crédito em dezembro
- **THEN** só os registros de dezembro são recalculados e novembro não muda

### Requirement: Resumo por atendimento e ponto de equilíbrio

O resumo MUST somar em centavos inteiros receita de serviços e de mensalidades, taxas, comissões,
produtos de bancada e despesas fixas (incluindo contas fixas ativas ainda não pagas no mês e
cadastradas até ele), e só no fim dividir pelo número de atendimentos. O ponto de equilíbrio MUST
ser arredondado para cima por mês e por dia de trabalho, e MUST ficar vazio quando a contribuição
não for positiva. Atendimentos concluídos antes da forma de pagamento entram pelo preço de tabela,
sem taxa, contados como "sem forma".

#### Scenario: Mês sem sobra

- **WHEN** receita menos taxas, comissões e bancada não é positiva
- **THEN** o ponto de equilíbrio não é exibido como número
