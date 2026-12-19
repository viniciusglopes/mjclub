# Agendamento online

## Purpose

Permitir que o cliente marque horário no site da barbearia, sem cadastro. Documentado em
19/12/2026, incluindo o ES-0334 (commit c04604a).

## Requirements

### Requirement: Quatro passos no endereço

O agendamento SHALL seguir serviço, profissional, horário e dados, guardando as escolhas na URL. Os
passos já feitos SHALL ser links para voltar. Só profissionais ativos que fazem o serviço aparecem
na escolha.

#### Scenario: Voltar ao serviço

- **WHEN** a pessoa está no passo de horário e toca em "Serviço"
- **THEN** volta para a lista de serviços

### Requirement: Horários livres

O sistema SHALL oferecer 14 dias a partir de hoje e horários de 15 em 15 minutos dentro da grade
semanal do profissional, descartando os que não cabem até o fim do período, os que colidem com
atendimento pendente ou confirmado e os que já passaram. A tabela `schedule_exceptions` ainda não é
consultada nesse cálculo.

#### Scenario: Serviço não cabe no fim do período

- **WHEN** o período termina às 19:00 e o serviço dura 30 minutos
- **THEN** o último horário oferecido é 18:30

#### Scenario: Dia sem vaga

- **WHEN** o profissional não trabalha ou não tem horário livre na data
- **THEN** a página avisa e pede outra data

### Requirement: Dados preenchidos para quem já entrou

Na MJ Barbearia, o passo de dados SHALL vir com nome e celular do cliente que tem sessão. Os campos
continuam editáveis.

#### Scenario: Cliente com sessão

- **WHEN** um cliente com sessão chega ao último passo na MJ
- **THEN** nome e celular já estão preenchidos

#### Scenario: Outra barbearia

- **WHEN** a barbearia não é a MJ
- **THEN** os campos vêm vazios, mesmo com sessão aberta

### Requirement: Plano reconhecido antes de confirmar

Para cliente com sessão e celular, o último passo SHALL reconhecer o plano ativo da assinatura
online ou do cadastro feito no balcão. Havendo desconto, SHALL mostrar o valor de tabela riscado e
o valor com o plano; sem desconto, SHALL avisar que o incluso no plano é acertado na barbearia.

#### Scenario: Plano do balcão sem desconto

- **WHEN** o cliente tem plano ativo lançado no painel e o serviço não tem desconto
- **THEN** aparece o valor de tabela e o aviso de que o incluso é acertado na barbearia

#### Scenario: Plano com desconto

- **WHEN** o plano do cliente reduz o preço do serviço
- **THEN** aparecem o valor de tabela riscado e "Com o seu <plano>" com o valor final

### Requirement: Confirmação validada no servidor

Ao confirmar, o servidor SHALL exigir nome com 2 ou mais caracteres, celular de 10 ou 11 dígitos e
observação de até 280 caracteres, conferir que serviço e profissional são da barbearia e
compatíveis, e recalcular o preço pelo celular informado. O preço e o desconto MUST ser gravados no
agendamento.

#### Scenario: Profissional não faz o serviço

- **WHEN** chega um envio com profissional que não faz o serviço
- **THEN** nada é gravado e a pessoa volta ao formulário com o aviso

#### Scenario: Desconto por plano do balcão

- **WHEN** o celular informado é de cliente ativo com plano do balcão que dá desconto
- **THEN** o agendamento é gravado com o desconto e sem identificador de assinatura online

### Requirement: Sem sobreposição de horário

O banco MUST impedir dois atendimentos pendentes ou confirmados sobrepostos para o mesmo
profissional.

#### Scenario: Dois clientes no mesmo horário

- **WHEN** o horário é ocupado por outra pessoa antes da confirmação
- **THEN** aparece "Esse horário acabou de ser ocupado. Escolha outro."

### Requirement: Comprovante

Depois de confirmar, o sistema SHALL mostrar o comprovante com data, serviço, profissional, dados
informados, valor e economia do clube, se houver. O comprovante MUST abrir somente no endereço da
barbearia em que foi criado.

#### Scenario: Comprovante no endereço de outra barbearia

- **WHEN** o identificador do agendamento é aberto sob o slug de outra barbearia
- **THEN** a resposta é 404
