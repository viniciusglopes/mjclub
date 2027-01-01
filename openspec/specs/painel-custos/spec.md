# painel-custos Specification

## Purpose
Tela de Custos do painel (Dono e Gerente): despesas, contas fixas, mensalidades do
clube recebidas, regras de taxa e comissão e o resumo do mês (custo e lucro por
atendimento, ponto de equilíbrio e lucro por serviço). Documentado em 01/01/2027 a
partir de `src/lib/painel/custos.ts`, `src/app/painel/actions.ts` e
`supabase/migrations/20261219120000_custos.sql`.

## Requirements

### Requirement: Despesas e contas fixas
O sistema SHALL registrar despesa com descrição, categoria da lista fixa (Aluguel,
Energia, ..., "Produtos de bancada", Outros), valor positivo, forma (`pix`,
`dinheiro`, `debito`, `credito`) e data que MUST NOT estar no futuro. Contas fixas têm
nome, categoria, valor e dia de vencimento (1 a 31). Pagar conta fixa MUST usar data
dentro do mês pago e só pode ocorrer uma vez por mês. Despesas podem ser canceladas.

#### Scenario: Conta fixa paga duas vezes
- **WHEN** a mesma conta fixa é paga de novo no mesmo mês
- **THEN** a tela mostra "Esta conta já foi paga neste mês."

#### Scenario: Data fora do mês
- **WHEN** a data do pagamento não pertence ao mês da conta
- **THEN** o campo pede uma data daquele mês

### Requirement: Mensalidades do clube recebidas
O sistema SHALL registrar o recebimento da mensalidade de uma assinatura de balcão por
mês (não futuro), com valor, forma, data e profissional opcional, uma vez por mês por
assinatura, e permitir cancelar o recebimento.

#### Scenario: Mensalidade repetida
- **WHEN** a mensalidade do mesmo mês é lançada de novo
- **THEN** a tela mostra "Esta mensalidade já foi recebida neste mês."

### Requirement: Regras de taxa e comissão
Dono e Gerente SHALL definir taxa percentual por forma de pagamento (0 a 100, até 2
casas), comissão de serviço por profissional, se a comissão incide sobre o valor
líquido da taxa e os dias trabalhados no mês (1 a 31). Padrão: taxas zero, comissão
sobre o líquido, 26 dias. Salvar recalcula o mês atual.

#### Scenario: Percentual inválido
- **WHEN** uma taxa passa de 100 ou tem mais de 2 casas
- **THEN** o campo mostra "De 0 a 100, com até 2 casas."

### Requirement: Resumo do mês
O resumo SHALL somar receita de serviços (valor cobrado nos atendimentos concluídos) e
de mensalidades, taxas, comissões, bancada (categoria "Produtos de bancada") e fixos
(demais despesas mais contas fixas ativas ainda não pagas no mês, desconsiderando
contas criadas depois do mês). Por atendimento mostra ticket, taxa, comissão, bancada,
despesas, custo, lucro e contribuição. O ponto de equilíbrio (atendimentos por mês e
por dia) MUST ser omitido quando a contribuição não for positiva. Atendimentos
concluídos sem forma de pagamento entram pelo preço de tabela, sem taxa, e são
contados à parte.

#### Scenario: Mês sem sobra
- **WHEN** a contribuição do mês é zero ou negativa
- **THEN** o ponto de equilíbrio não é exibido

### Requirement: Lucro por serviço
Para cada serviço, o sistema SHALL estimar o lucro pelo preço de tabela usando a taxa
média do que foi cobrado no mês (sem cobrança, a média das taxas de Pix, débito e
crédito), a comissão média dos profissionais ativos e a bancada e as despesas por
atendimento do resumo.

#### Scenario: Mês sem cobrança
- **WHEN** não houve receita de serviços no mês
- **THEN** a taxa usada é a média das taxas de Pix, débito e crédito
