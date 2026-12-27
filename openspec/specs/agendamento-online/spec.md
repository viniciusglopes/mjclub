# agendamento-online

## Purpose

Agendamento público em `/<slug>/agendar`, em 4 passos (serviço, profissional, horário, dados),
sem cadastro, com preço de clube aplicado pelo telefone. Documentado em 26/12/2026 a partir do
commit 10b2916 (`src/app/[slug]/agendar/`, `src/lib/availability.ts`, `src/lib/booking.ts`,
`src/lib/pricing.ts`, `src/lib/cliente-logado.ts`).

## Requirements

### Requirement: Geração de horários livres

O sistema MUST oferecer horários das próximas 14 datas fatiando a grade semanal do profissional
de 15 em 15 minutos, descartando o que não cabe até o fim da janela, o que colide com atendimento
ativo e o que já passou. Todo horário MUST usar o offset fixo de São Paulo (`-03:00`).

#### Scenario: Serviço de 45 minutos no fim do expediente

- **WHEN** a janela termina às 19:00 e o serviço dura 45 minutos
- **THEN** o último horário oferecido é 18:15

#### Scenario: Horário já ocupado

- **WHEN** existe atendimento ativo que sobrepõe o intervalo
- **THEN** esse horário não aparece

### Requirement: Confirmação do agendamento no servidor

Ao confirmar, o sistema MUST resolver a barbearia de novo pelo slug, validar nome (mínimo 2
caracteres), celular com DDD (10 ou 11 dígitos) e observação de até 280 caracteres, conferir que o
profissional é desta barbearia e faz o serviço, e recalcular o preço no servidor. O agendamento
MUST guardar preço e desconto congelados e o fim = início + duração do serviço.

#### Scenario: Profissional que não faz o serviço

- **WHEN** o formulário envia um profissional que não está ligado ao serviço
- **THEN** volta para o agendamento com o erro "Esse profissional não está disponível para o serviço."

#### Scenario: Conflito de horário no banco

- **WHEN** a gravação falha porque o horário foi ocupado
- **THEN** volta para o passo com a mensagem do erro e as escolhas preservadas na URL

#### Scenario: Sucesso

- **WHEN** o agendamento é gravado
- **THEN** a pessoa é levada para `/<slug>/agendar/confirmado/<id>`

### Requirement: Preço de membro

O preço MUST seguir uma regra única: sem plano paga a tabela; com plano vale o
`member_price_cents` do serviço quando existe, senão a tabela menos o `discount_percent` do plano,
nunca acima da tabela. O plano MUST ser reconhecido pela assinatura online ativa do telefone ou,
na falta dela, pela assinatura de balcão (cliente cadastrado no painel) do mesmo telefone.

#### Scenario: Cliente com plano lançado no balcão

- **WHEN** o telefone não tem assinatura online mas tem plano ativo cadastrado no painel
- **THEN** o desconto do plano é aplicado, sem id de assinatura online no agendamento

### Requirement: Dados preenchidos para quem já entrou

No último passo, na barbearia legada (MJ), o sistema SHALL preencher nome e celular de quem tem
sessão de cliente ou membro (ES-0334). Nas outras barbearias nada é preenchido.

#### Scenario: Cliente logado agenda

- **WHEN** um cliente com sessão chega ao passo de dados na MJ
- **THEN** nome e celular já vêm preenchidos
