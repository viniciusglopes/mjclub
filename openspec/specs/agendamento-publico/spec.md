# agendamento-publico Specification

## Purpose
Agendamento online sem cadastro em `/<slug>/agendar`: escolha de serviço,
profissional, data e horário, cálculo de vagas e de preço (com desconto de clube) e
comprovante. Documentado em 01/01/2027 a partir de `src/lib/availability.ts`,
`src/lib/booking.ts`, `src/lib/pricing.ts` e `src/app/[slug]/agendar`.

## Requirements

### Requirement: Cálculo de horários livres
O sistema SHALL oferecer horários a partir da grade semanal do profissional para o
dia da semana escolhido, em passos de 15 minutos, descartando horários cujo fim
ultrapasse a janela, que se sobreponham a atendimento ativo do profissional ou que
já tenham passado. Todos os horários MUST usar o fuso fixo de São Paulo (`-03:00`).
A tela SHALL oferecer as próximas 14 datas a partir de hoje.

#### Scenario: Serviço de 45 min em janela 09:00–10:00
- **WHEN** o profissional trabalha das 09:00 às 10:00 e o serviço dura 45 minutos
- **THEN** são oferecidos 09:00 e 09:15, e nenhum horário que termine após 10:00

#### Scenario: Horário ocupado
- **WHEN** já existe atendimento ativo do profissional das 09:00 às 09:30
- **THEN** nenhum horário que intersecte esse intervalo é oferecido

#### Scenario: Dia sem grade
- **WHEN** o profissional não tem janela no dia da semana escolhido
- **THEN** nenhuma vaga é oferecida

### Requirement: Confirmação validada no servidor
A confirmação (`bookAppointment`) SHALL resolver a barbearia de novo pelo slug,
validar nome (mín. 2 caracteres), celular (10 ou 11 dígitos) e observação (até 280
caracteres), e MUST exigir que o profissional seja daquela barbearia e faça o
serviço. O preço MUST ser recalculado no servidor; valores do formulário nunca são
usados como preço. O atendimento nasce com status `confirmed` e o fim é início +
duração do serviço.

#### Scenario: Profissional que não faz o serviço
- **WHEN** o formulário envia um profissional que não está vinculado ao serviço
- **THEN** a pessoa volta para o agendamento com a mensagem de profissional indisponível e nada é gravado

#### Scenario: Agendamento concluído
- **WHEN** os dados são válidos e o horário está livre
- **THEN** o atendimento é gravado e a pessoa é levada a `/<slug>/agendar/confirmado/<id>`

### Requirement: Horário não pode ser reservado duas vezes
O sistema MUST recusar um atendimento que se sobreponha a outro ativo do mesmo
profissional (constraint de exclusão no banco; verificação equivalente no driver
`demo`), devolvendo a pessoa ao formulário com mensagem de erro. Horários encostados
e atendimentos cancelados não bloqueiam.

#### Scenario: Corrida pelo mesmo horário
- **WHEN** duas pessoas confirmam o mesmo horário com o mesmo profissional
- **THEN** a segunda recebe erro pedindo outro horário

### Requirement: Preço de membro
O preço SHALL seguir uma única regra (`priceFor`): sem plano, preço de tabela; com
plano, `member_price_cents` do serviço quando definido, senão tabela menos o
`discount_percent` do plano; o preço de membro MUST nunca passar da tabela. O plano
considerado é o da assinatura online ativa do perfil com aquele celular ou, na falta
dela, o plano lançado no balcão para o cliente do cadastro da barbearia com aquele
celular. O atendimento guarda preço e desconto congelados no momento da reserva.

#### Scenario: Cliente com plano lançado no balcão
- **WHEN** o celular informado não tem assinatura online, mas é de um cliente com plano ativo no cadastro da barbearia
- **THEN** o desconto do plano é aplicado, sem id de assinatura online no atendimento

### Requirement: Dados de quem já entrou pré-preenchidos
Na barbearia legado, o sistema SHALL pré-preencher nome e celular no agendamento
quando houver sessão de cliente ou membro. Nas demais barbearias nada é
pré-preenchido.

#### Scenario: Cliente logado na MJ
- **WHEN** um cliente com sessão abre o agendamento da barbearia legado
- **THEN** nome e celular já vêm preenchidos
