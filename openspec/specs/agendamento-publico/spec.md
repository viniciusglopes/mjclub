# agendamento-publico

> Criada em 31/12/2026 a partir do código da branch claude/mjclub-saas-poc-vo6dg9 (HEAD 10b2916).
> Código: `src/app/[slug]/agendar/*`, `src/lib/booking.ts`, `src/lib/availability.ts`,
> `src/lib/pricing.ts`, `src/lib/cliente-logado.ts`, constraint de exclusão em `appointments`.

## Purpose

Agendamento online sem cadastro no site de cada barbearia: serviço, profissional, data/horário e
dados do cliente, com preço calculado no servidor (inclusive desconto de clube) e comprovante.

## Requirements

### Requirement: Fluxo em passos
O agendamento em `/<slug>/agendar` SHALL seguir os passos serviço, profissional, data e horário,
e dados do cliente, guardando as escolhas na query string (`servico`, `profissional`, `data`,
`horario`). Só profissionais que fazem o serviço escolhido MUST ser oferecidos. As datas
oferecidas SHALL ser as 14 próximas a partir de hoje em São Paulo.

#### Scenario: Voltar a um passo feito
- **WHEN** o cliente clica em um passo já concluído
- **THEN** volta àquele passo mantendo as escolhas anteriores a ele

### Requirement: Horários livres
Os horários SHALL ser gerados a partir da grade semanal do profissional para o dia da semana,
em intervalos de 15 minutos, descartando o que não cabe até o fim da janela pela duração do
serviço, o que já passou e o que colide com atendimento `pending` ou `confirmed` do mesmo
profissional. Os horários usam o offset fixo `-03:00`.

#### Scenario: Horário ocupado
- **WHEN** o profissional tem atendimento confirmado das 10:00 às 10:45
- **THEN** nenhum horário cujo atendimento se sobreponha a esse intervalo é oferecido

### Requirement: Confirmação com preço calculado no servidor
Ao confirmar, o sistema SHALL resolver a barbearia de novo pelo slug, validar nome (mínimo 2
caracteres), celular (10 ou 11 dígitos) e observação (até 280), conferir que o serviço é da
barbearia e que o profissional faz o serviço, e recalcular o preço no servidor. O preço e o
desconto MUST ficar congelados no agendamento.

#### Scenario: Profissional de outro serviço
- **WHEN** o formulário traz um profissional que não faz o serviço
- **THEN** o agendamento não é criado e o cliente volta ao fluxo com "Esse profissional não está disponível para o serviço."

#### Scenario: Corrida pelo mesmo horário
- **WHEN** dois clientes confirmam o mesmo horário do mesmo profissional
- **THEN** o banco recusa o segundo e o cliente volta ao fluxo com a mensagem de erro

#### Scenario: Agendamento criado
- **WHEN** os dados são válidos e o horário está livre
- **THEN** o cliente é levado a `/<slug>/agendar/confirmado/<id>`, que só abre no endereço da própria barbearia

### Requirement: Preço de membro
O preço SHALL seguir a regra única: sem plano paga a tabela; com plano vale o `memberPriceCents`
do serviço quando existe, senão a tabela menos o `discountPercent` do plano, nunca acima da tabela.
O plano é encontrado pelo celular informado: assinatura online ativa do perfil ou, na falta dela,
plano lançado pela barbearia no painel para o cliente com esse celular.

#### Scenario: Cliente com plano do balcão
- **WHEN** o celular pertence a um cliente com plano lançado no painel e sem assinatura online
- **THEN** o desconto do plano é aplicado, mas o agendamento fica sem `membership_id`

### Requirement: Dados preenchidos para quem já entrou
No último passo, quando há sessão de cliente ou membro e a barbearia é a MJ (tenant legado), o
formulário SHALL vir com nome e celular preenchidos e com o preço já considerando o plano.

#### Scenario: Cliente logado em outra barbearia
- **WHEN** o cliente com sessão agenda em uma barbearia que não é a MJ
- **THEN** os campos não são preenchidos
