# Custos da barbearia

## Purpose

Mostrar a dono e gerente quanto custa e quanto sobra em cada atendimento, a partir das taxas, comissões, despesas, contas fixas e mensalidades de cada mês. Criado em 20/12/2026 a partir do commit f16f708 (ES-0342).

## Requirements

### Requirement: Acesso só para dono e gerente
A tela `/painel/<slug>/custos` e as tabelas `finance_settings`, `staff_commissions`, `recurring_expenses`, `expenses`, `membership_payments` e `appointment_costs` SHALL ser acessíveis apenas a dono e gerente da própria barbearia. A regra MUST valer na tela, nas ações e na RLS do banco.

#### Scenario: Barbeiro tenta abrir Custos
- **WHEN** um barbeiro abre `/painel/<slug>/custos`
- **THEN** ele é levado para a agenda e o item Custos não aparece no menu dele

#### Scenario: Consulta direta ao banco
- **WHEN** um barbeiro ou o dono de outra barbearia consulta as tabelas de custos
- **THEN** a RLS não devolve nenhuma linha

### Requirement: Navegação por mês e por parte
A tela SHALL ter as partes Custo por cliente (padrão), Despesas, Mensalidades e Ajustes, escolhidas por `parte`, e mostrar um mês por vez, escolhido por `mes` no formato `AAAA-MM` e contado no horário de Brasília.

#### Scenario: Mês inválido ou futuro
- **WHEN** `mes` está vazio, é inválido ou é posterior ao mês atual
- **THEN** a tela mostra o mês atual

#### Scenario: Data sugerida nos formulários
- **WHEN** a pessoa registra algo com um mês passado na tela
- **THEN** a data vem preenchida com o último dia daquele mês, e no mês atual vem com o dia de hoje

### Requirement: Custo e lucro por cliente
O sistema SHALL calcular, por atendimento concluído no mês, o ticket médio, a taxa, a comissão, os produtos de bancada, as despesas divididas, o custo e o lucro. A receita é a soma do que foi cobrado nos atendimentos com as mensalidades recebidas. As taxas e comissões das mensalidades também MUST entrar na conta. Venda de produto não entra.

#### Scenario: Conta fixa ainda não paga
- **WHEN** há conta fixa pendente no mês
- **THEN** o valor dela já entra nas despesas a dividir e a tela informa quanto ainda não foi pago

#### Scenario: Categoria Produtos de bancada
- **WHEN** uma despesa é lançada na categoria Produtos de bancada
- **THEN** ela aparece separada como bancada, e não nas despesas divididas

#### Scenario: Mês sem atendimento concluído
- **WHEN** o mês não tem nenhum atendimento concluído
- **THEN** a tela avisa que ainda não dá para calcular e mostra apenas a soma das despesas, se houver

#### Scenario: Custo maior que o ticket
- **WHEN** o custo por cliente passa do ticket médio
- **THEN** o resultado aparece como prejuízo por cliente

### Requirement: Ponto de equilíbrio
O sistema SHALL informar quantos atendimentos por mês e por dia pagam as despesas, arredondando para cima. O número por dia usa os dias de trabalho dos Ajustes.

#### Scenario: Atendimento que não deixa sobra
- **WHEN** a receita menos taxa, comissão e bancada é zero ou negativa
- **THEN** a tela mostra "Não dá para calcular" em vez de um número

### Requirement: Lucro por serviço
O sistema SHALL listar o lucro estimado de cada serviço ativo, e dos inativos feitos no mês, pelo preço da tabela. A conta usa a taxa média do que foi cobrado nos atendimentos do mês, a comissão média dos profissionais ativos e a bancada e as despesas por atendimento.

#### Scenario: Mês sem valor cobrado
- **WHEN** nenhum valor foi cobrado em atendimentos no mês
- **THEN** a taxa média usada é a média das taxas de Pix, débito e crédito

### Requirement: Atendimento sem forma de pagamento
Atendimentos concluídos sem registro em `appointment_costs` SHALL entrar na conta pelo preço do agendamento, sem taxa e com a comissão vigente, e ser listados com link para o dia na agenda.

#### Scenario: Atendimento concluído antes do ES-0342
- **WHEN** o mês tem um atendimento concluído sem forma de pagamento
- **THEN** ele aparece em "Sem forma de pagamento" para dono ou gerente completar pela agenda

### Requirement: Taxa e comissão congeladas
O banco SHALL calcular e gravar taxa e comissão no momento em que o atendimento é concluído ou a mensalidade é recebida. Essas tabelas MUST ser gravadas só pelas funções do banco, nunca por escrita direta da sessão do usuário.

#### Scenario: Tentativa de alterar a taxa direto
- **WHEN** um dono tenta alterar `appointment_costs` sem passar pela função
- **THEN** o banco recusa

### Requirement: Ajustes de taxas e comissões
Dono e gerente SHALL definir a taxa de dinheiro, Pix, débito e crédito, a comissão de cada profissional, se a taxa é descontada antes da comissão e os dias de trabalho por mês. Percentuais vão de 0 a 100 com até duas casas, e os dias de trabalho de 1 a 31. Sem ajuste salvo valem taxas e comissões zero, desconto da taxa ligado e 26 dias.

#### Scenario: Salvar ajustes
- **WHEN** os ajustes são salvos
- **THEN** atendimentos e mensalidades do mês atual são recalculados e os dos outros meses ficam como estavam

#### Scenario: Atendimento pago pelo plano
- **WHEN** o recálculo encontra um atendimento com forma "plano"
- **THEN** cobrança, taxa e comissão dele continuam em zero

#### Scenario: Profissional de outra barbearia
- **WHEN** o pedido traz comissão para profissional de outra barbearia
- **THEN** o banco recusa a operação inteira

### Requirement: Despesas do mês
Dono e gerente SHALL registrar despesas com descrição, categoria da lista, valor maior que zero, forma de pagamento e data até hoje. Despesa não é apagada: é cancelada, guardando quem cancelou e quando.

#### Scenario: Data futura
- **WHEN** a data informada é posterior a hoje
- **THEN** o formulário recusa com "A data não pode ser no futuro."

#### Scenario: Cancelar despesa
- **WHEN** a despesa é cancelada
- **THEN** ela sai da lista e das contas do mês, e a linha continua no banco

### Requirement: Contas fixas
Dono e gerente SHALL cadastrar contas que se repetem, com nome, categoria, valor, dia do vencimento de 1 a 31 e situação. Cada conta ativa aparece como pendente em todo mês a partir do mês do cadastro até ser paga, e a mesma conta MUST ser paga no máximo uma vez por mês.

#### Scenario: Pagar conta fixa
- **WHEN** a pessoa registra o pagamento com uma data do mês que está na tela
- **THEN** é criada uma despesa ligada à conta, com o nome e a categoria dela, e a conta sai das pendentes

#### Scenario: Data fora do mês na tela
- **WHEN** a data do pagamento é de outro mês
- **THEN** o formulário recusa e pede uma data daquele mês

#### Scenario: Pagamento repetido
- **WHEN** a conta já tem pagamento não cancelado no mês
- **THEN** o sistema responde "Esta conta já foi paga neste mês."

#### Scenario: Cancelar o pagamento de uma conta fixa
- **WHEN** a despesa ligada à conta fixa ativa é cancelada
- **THEN** a conta volta a aparecer como pendente naquele mês

#### Scenario: Vencimento em mês curto
- **WHEN** o dia do vencimento não existe no mês
- **THEN** a tela mostra o último dia do mês como vencimento

### Requirement: Mensalidades recebidas
Dono e gerente SHALL registrar o recebimento da mensalidade de cliente colocado no clube pelo painel, com valor, data, forma e, se houver, o profissional que recebe a comissão. Cada assinatura MUST ter no máximo um recebimento válido por mês de referência.

#### Scenario: Lista a receber
- **WHEN** a parte Mensalidades é aberta
- **THEN** aparecem os clientes com plano ativo iniciado até aquele mês e ainda sem recebimento, com o preço do plano sugerido

#### Scenario: Recebimento repetido
- **WHEN** já existe recebimento não cancelado no mês
- **THEN** o sistema responde "Esta mensalidade já foi recebida neste mês."

#### Scenario: Cancelar recebimento
- **WHEN** o recebimento é cancelado
- **THEN** a linha fica guardada como cancelada e a mensalidade pode ser registrada de novo

#### Scenario: Assinatura feita pelo site
- **WHEN** o cliente assinou pela página pública do clube
- **THEN** ele não aparece em Mensalidades, que lê só `customer_memberships`
