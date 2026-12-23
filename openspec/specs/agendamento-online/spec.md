# Agendamento online

## Purpose

Permitir que o cliente marque horário sozinho no site da barbearia, sem cadastro, vendo só horários livres e o preço que vale para ele. Documentado em 20/12/2026 a partir do código do commit f16f708.

## Requirements

### Requirement: Agendamento em quatro passos
A página `/<slug>/agendar` SHALL conduzir por serviço, profissional, horário e dados do cliente. O estado fica no endereço e os passos feitos viram link para voltar.

#### Scenario: Link com serviço escolhido
- **WHEN** o endereço já traz um serviço válido
- **THEN** a página abre na escolha do profissional, só com quem faz aquele serviço

### Requirement: Horários livres
O sistema SHALL oferecer datas de hoje até 13 dias à frente e horários a cada 15 minutos dentro da grade semanal do profissional. MUST ficar de fora o que não cabe até o fim do período, o que cruza atendimento pendente ou confirmado e o que já passou. A tabela `schedule_exceptions` (folgas e bloqueios) existe no banco, mas o código não a consulta.

#### Scenario: Dia sem horário
- **WHEN** não há horário livre na data
- **THEN** a página avisa e pede outra data

### Requirement: Confirmação no servidor
Ao confirmar, o servidor SHALL resolver a barbearia pelo slug, conferir serviço e profissional, exigir nome e celular com DDD e recalcular o preço. O banco MUST recusar sobreposição com atendimento pendente ou confirmado do mesmo profissional.

#### Scenario: Horário tomado durante o preenchimento
- **WHEN** outra pessoa ocupa o horário antes da confirmação
- **THEN** o cliente vê "Esse horário acabou de ser ocupado. Escolha outro."

#### Scenario: Agendamento aceito
- **WHEN** os dados são válidos e o horário está livre
- **THEN** o atendimento nasce confirmado, com preço e desconto congelados, e o comprovante é aberto

### Requirement: Preço de membro
O preço SHALL ser o da tabela, salvo quando o celular tem plano ativo na barbearia, assinado pelo site ou lançado no balcão. Nesse caso vale o preço de membro do serviço ou, sem ele, o percentual do plano, e MUST nunca passar do preço da tabela.

#### Scenario: Plano do balcão
- **WHEN** o celular é de cliente com plano lançado no painel
- **THEN** o desconto é aplicado, sem gravar o id da assinatura no agendamento

### Requirement: Cliente já conectado
Na MJ Barbearia, quem já entrou em `/entrar` SHALL encontrar nome e celular preenchidos e ver o plano reconhecido antes de confirmar.

#### Scenario: Plano sem desconto percentual
- **WHEN** o cliente conectado tem plano que não gera desconto naquele serviço
- **THEN** a página informa que o incluso no plano é acertado na barbearia

### Requirement: Comprovante
O comprovante em `/<slug>/agendar/confirmado/<id>` SHALL mostrar data, serviço, profissional, cliente, valor e economia do clube, quando houver.

#### Scenario: Comprovante de outra barbearia
- **WHEN** o id pertence a outra barbearia
- **THEN** a página responde 404
