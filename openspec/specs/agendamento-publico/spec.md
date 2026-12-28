# agendamento-publico

> Documentado em 28/12/2026 a partir do commit 10b2916.
> Código: `src/app/[slug]/agendar/`, `src/lib/availability.ts`, `src/lib/booking.ts`, `src/lib/pricing.ts`, `src/lib/cliente-logado.ts`.

## Purpose

Fluxo público de agendamento em `/<slug>/agendar`, sem cadastro: serviço → profissional → horário → confirmação com nome e celular, e comprovante em `/<slug>/agendar/confirmado/<id>`.

## Requirements

### Requirement: Horários livres

O sistema SHALL oferecer as próximas 14 datas (fuso America/Sao_Paulo, offset fixo -03:00) e, para cada data, fatiar a grade semanal do profissional de 15 em 15 minutos, descartando horários que não cabem até o fim da janela, que colidem com atendimento ativo ou que já passaram.

#### Scenario: Horário ocupado
- **WHEN** o profissional já tem atendimento ativo das 10:00 às 10:30 e o serviço dura 30 min
- **THEN** os horários que se sobrepõem a esse intervalo não aparecem

### Requirement: Confirmação validada no servidor

A confirmação SHALL resolver a barbearia de novo pelo slug, validar nome (mínimo 2 caracteres), celular com DDD (10 ou 11 dígitos) e observação de até 280 caracteres, e exigir que o serviço exista na barbearia e que o profissional seja dela e faça o serviço. O fim do atendimento é o início mais a duração do serviço. Em erro, o cliente volta ao passo com a mensagem em `?erro=`.

#### Scenario: Profissional que não faz o serviço
- **WHEN** o formulário traz um profissional que não está ligado ao serviço
- **THEN** o agendamento é recusado com "Esse profissional não está disponível para o serviço."

#### Scenario: Horário tomado entre a escolha e a confirmação
- **WHEN** o banco recusa por sobreposição no mesmo profissional
- **THEN** o cliente volta à tela com a mensagem de erro e nada é gravado

### Requirement: Preço de membro recalculado no servidor

O preço SHALL ser recalculado no servidor pela regra única: sem plano paga a tabela; com plano vale `member_price_cents` do serviço quando existe, senão o `discount_percent` do plano, nunca acima da tabela. O plano é encontrado pelo celular: assinatura online ativa do perfil ou, na falta, plano lançado no balcão (`customer_memberships`). Preço e desconto ficam congelados no agendamento; só a assinatura online grava `membership_id`.

#### Scenario: Cliente do plano de balcão
- **WHEN** o celular informado pertence a um cliente com plano ativo lançado no painel
- **THEN** o agendamento recebe o preço de membro, sem `membership_id`

### Requirement: Dados preenchidos para quem já entrou

Na barbearia legada, quem tem sessão de cliente ou membro SHALL ver nome e celular já preenchidos no passo de confirmação, com o preço de membro já aplicado. Nas outras barbearias nada é preenchido.

#### Scenario: Cliente logado na MJ
- **WHEN** um cliente com sessão abre o passo 3 em `/<slug-legado>/agendar`
- **THEN** o formulário vem com seu nome e celular

### Requirement: Comprovante isolado por barbearia

O comprovante SHALL buscar o agendamento filtrando pela barbearia do endereço; agendamento de outra barbearia responde 404.

#### Scenario: Id de outra barbearia
- **WHEN** alguém abre `/<slug-a>/agendar/confirmado/<id-da-barbearia-b>`
- **THEN** a página responde 404
