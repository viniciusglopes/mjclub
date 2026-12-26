# acesso-cliente

## Purpose

Entrada única em `/entrar` para cliente e equipe, sessão de cookie da POC e a área "Minha conta"
da barbearia legada (MJ). Documentado em 26/12/2026 a partir do commit 10b2916
(`src/app/(legado)/entrar/`, `src/app/(legado)/minha-conta/`, `src/lib/session.ts`).

## Requirements

### Requirement: Um Entrar para cliente e equipe

O campo de identificação MUST encaminhar para o login da equipe quando contém `@` (e-mail e
senha no Supabase Auth, redirecionando para `/painel`) e para o login de cliente quando é celular
ou CPF. E-mail inexistente e senha errada MUST receber a mesma resposta. Sem a configuração do
Supabase Auth, o login da equipe MUST avisar que não está ativo no ambiente.

#### Scenario: Equipe entra pelo /entrar

- **WHEN** alguém informa e-mail e senha válidos
- **THEN** a sessão do Supabase é criada e a pessoa vai para `/painel`

### Requirement: Login de cliente com confirmação cruzada

O login de cliente MUST aceitar celular com DDD (removendo o prefixo 55) ou CPF válido, procurar
primeiro como celular e depois como CPF, e exigir os 4 últimos dígitos do OUTRO dado (CPF quando
entrou por celular, celular quando entrou por CPF). Cadastro sem o outro dado MUST ser recusado.
O CPF MUST NOT ir para o cookie.

#### Scenario: Entrar pelo celular

- **WHEN** o celular existe e o cadastro tem CPF
- **THEN** o sistema pede os 4 últimos números do CPF antes de abrir a conta

#### Scenario: Confirmação errada

- **WHEN** os 4 dígitos não conferem
- **THEN** a tela mostra "Não confere com o cadastro." e nenhuma sessão é criada

#### Scenario: Número desconhecido

- **WHEN** nem celular nem CPF são encontrados
- **THEN** a pessoa é orientada a usar o celular do agendamento ou falar com a barbearia

### Requirement: Limite de tentativas

O `/entrar` MUST limitar a 10 tentativas por IP em 10 minutos, usando o último IP de
`x-forwarded-for` (o acrescentado pelo proxy), com contagem em memória do processo.

#### Scenario: Varredura de números

- **WHEN** um IP passa de 10 tentativas na janela
- **THEN** recebe "Muitas tentativas. Espere alguns minutos e tente de novo."

### Requirement: Sessão assinada da POC

A sessão de cliente, membro, equipe legada ou parceiro MUST ser um cookie `httpOnly` assinado com
HMAC-SHA256 usando `POC_SESSION_SECRET`, válido por 30 dias. Em produção, sem a variável, a
requisição MUST falhar em vez de usar o segredo fixo de desenvolvimento. Cookie com assinatura
inválida MUST ser ignorado.

#### Scenario: Cookie adulterado

- **WHEN** o payload do cookie é alterado sem nova assinatura
- **THEN** a sessão é tratada como inexistente

### Requirement: Minha conta

`/minha-conta` MUST exigir sessão de cliente ou membro e mostrar carteirinha (assinatura online ou,
na falta, a de balcão), benefícios e histórico de agendamentos pelo celular. Só a assinatura online
permite resgatar benefício.

#### Scenario: Sem sessão

- **WHEN** alguém abre `/minha-conta` sem sessão de cliente
- **THEN** é redirecionado para `/entrar`
