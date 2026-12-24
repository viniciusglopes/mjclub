# agendamento-publico

> Criado em 24/12/2026 a partir do código da branch claude/mjclub-saas-poc-vo6dg9 (último commit 10b2916).

## Purpose

Agendamento online sem cadastro em `/<slug>/agendar`: escolha de serviço, profissional e horário, cálculo do preço (com desconto do clube) no servidor e comprovante. Código em `src/app/[slug]/agendar/`, `src/lib/availability.ts`, `src/lib/booking.ts` e `src/lib/pricing.ts`.

## Requirements

### Requirement: Horários livres a partir da grade semanal
O sistema SHALL gerar os horários de um profissional fatiando cada faixa da grade semanal do dia em passos de 15 minutos, descartando o que não cabe até o fim da faixa, o que colide com atendimento ativo e o que já passou. As datas oferecidas são os próximos 14 dias, no fuso de São Paulo (offset fixo -03:00).

#### Scenario: Horário encostado no fim do expediente
- **WHEN** o serviço dura 45 minutos e a faixa termina às 19:00
- **THEN** o último horário oferecido é 18:15

#### Scenario: Horário já ocupado
- **WHEN** existe atendimento ativo do profissional das 10:00 às 10:30
- **THEN** nenhum horário que se sobreponha a esse intervalo é oferecido

### Requirement: Confirmação validada no servidor
A ação `bookAppointment` SHALL resolver a barbearia de novo pelo slug do formulário (nunca aceitar tenantId do cliente), exigir nome com 2+ caracteres e celular com 10 ou 11 dígitos, recusar serviço que não seja da barbearia e profissional que não seja dela ou não faça o serviço, e gravar o fim como início + duração do serviço.

#### Scenario: Profissional que não faz o serviço
- **WHEN** o formulário envia um profissional sem vínculo com o serviço
- **THEN** a pessoa volta para o agendamento com "Esse profissional não está disponível para o serviço."

#### Scenario: Agendamento confirmado
- **WHEN** os dados são válidos e o horário está livre
- **THEN** o atendimento é criado e a pessoa vai para `/<slug>/agendar/confirmado/<id>`

### Requirement: Sobreposição recusada
O banco MUST recusar dois atendimentos ativos sobrepostos no mesmo profissional (constraint `appointments_no_overlap`), e a aplicação SHALL traduzir a recusa para mensagem amigável.

#### Scenario: Dois clientes no mesmo horário
- **WHEN** outra pessoa confirmou o mesmo horário segundos antes
- **THEN** a pessoa vê "Esse horário acabou de ser ocupado. Escolha outro."

### Requirement: Preço de membro calculado no servidor
O preço SHALL ser recalculado no servidor pelo celular informado: sem plano paga a tabela; com plano online ativo ou plano lançado no balcão (cliente da barbearia com assinatura de balcão) vale o `member_price_cents` do serviço quando existe, senão a tabela menos o `discount_percent` do plano, nunca acima da tabela. O atendimento guarda preço e desconto congelados; só o plano online guarda o id da assinatura.

#### Scenario: Cliente com plano de balcão
- **WHEN** o celular pertence a um cliente com assinatura lançada no painel e o serviço tem preço de membro
- **THEN** o atendimento é gravado com o preço de membro e o desconto correspondente, sem `membership_id`

### Requirement: Dados preenchidos para quem já entrou
No passo de identificação, quando há sessão de cliente ou membro no tenant legado (MJ), o formulário SHALL vir com nome e celular da sessão. Nas demais barbearias não há preenchimento.

#### Scenario: Cliente logado na MJ agenda
- **WHEN** um cliente que entrou por `/entrar` chega ao passo 3 do agendamento da MJ
- **THEN** nome e celular já aparecem preenchidos
