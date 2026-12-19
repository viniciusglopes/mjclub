# Entrar e conta do cliente

## Purpose

Oferecer um único "Entrar" para cliente e equipe e mostrar ao cliente da MJ a carteirinha, os
horários, o histórico e os benefícios. Documentado em 19/12/2026 a partir do ES-0333 (commit 06ecb2a).

## Requirements

### Requirement: Entrada única

`/entrar` SHALL aceitar celular, CPF ou e-mail em um só campo. Texto com `@` SHALL seguir para o
login da equipe; números SHALL seguir para a conta do cliente. A senha só aparece quando o texto
digitado parece e-mail.

#### Scenario: Equipe entra pelo e-mail

- **WHEN** a pessoa informa e-mail e senha corretos
- **THEN** a sessão da equipe é aberta e ela vai para `/painel`

#### Scenario: E-mail ou senha errados

- **WHEN** o e-mail não existe ou a senha está errada
- **THEN** a mensagem é a mesma: "E-mail ou senha incorretos."

### Requirement: Identificação do cliente com confirmação

O cliente SHALL ser procurado na MJ primeiro pelo celular e depois pelo CPF. Para entrar, MUST
confirmar os 4 últimos números do outro dado: do CPF, se entrou pelo celular, ou do celular, se
entrou pelo CPF.

#### Scenario: Entrada pelo celular

- **WHEN** o celular é encontrado e o cadastro tem CPF
- **THEN** a tela pede os 4 últimos números do CPF antes de abrir a conta

#### Scenario: Confirmação errada

- **WHEN** os 4 números não conferem
- **THEN** aparece "Não confere com o cadastro." e nenhuma sessão é aberta

#### Scenario: Cadastro incompleto

- **WHEN** falta o outro dado no cadastro, como em quem só agendou ou só assinou pelo site
- **THEN** a entrada é recusada e a pessoa é orientada a pedir à barbearia que complete o cadastro

#### Scenario: Número desconhecido

- **WHEN** o número é válido mas não tem vínculo com a MJ
- **THEN** a tela avisa que não encontrou o número

### Requirement: Vínculo com a barbearia

O cliente SHALL ser reconhecido por cadastro ativo em `customers`, por agendamento com o celular
ou por assinatura online ativa na barbearia. Um perfil da plataforma sem vínculo com a barbearia
MUST NOT ser aceito.

#### Scenario: Perfil só de outra barbearia

- **WHEN** o celular tem perfil na plataforma mas nenhum vínculo com a MJ
- **THEN** o número é tratado como não encontrado

### Requirement: Limite de tentativas

`/entrar` SHALL aceitar até 10 envios por IP em 10 minutos, somando cliente e equipe. A contagem
fica na memória do processo e zera quando ele reinicia.

#### Scenario: Décimo primeiro envio

- **WHEN** o mesmo IP faz o 11º envio em 10 minutos
- **THEN** aparece "Muitas tentativas" e nada é consultado

### Requirement: Sessão em cookie assinado

A sessão do cliente SHALL ficar em cookie `httpOnly` assinado, com validade de 30 dias, e MUST NOT
conter o CPF. Em produção, sem `POC_SESSION_SECRET`, o sistema MUST falhar em vez de usar um segredo
padrão.

#### Scenario: Cookie adulterado

- **WHEN** a assinatura do cookie não confere
- **THEN** a pessoa é tratada como sem sessão

### Requirement: Minha conta

`/minha-conta` SHALL exigir sessão de cliente ou membro e mostrar carteirinha, próximos
agendamentos e histórico com a situação de cada visita. A carteirinha SHALL vir da assinatura online
ou, na falta dela, do plano lançado no balcão.

#### Scenario: Sem sessão

- **WHEN** alguém sem sessão de cliente abre `/minha-conta`
- **THEN** é levado para `/entrar`

#### Scenario: Cliente com plano do balcão

- **WHEN** o cliente só tem plano lançado no painel
- **THEN** vê a carteirinha, mas não a lista de benefícios para gerar código

#### Scenario: Cliente sem plano

- **WHEN** o cliente não tem plano ativo
- **THEN** vê o convite para conhecer os planos e continua vendo agendamentos e histórico

### Requirement: Sair

O botão "Sair" SHALL apagar a sessão do cliente e levar para `/`.

#### Scenario: Cliente sai

- **WHEN** o cliente toca em "Sair"
- **THEN** o cookie é removido e a página inicial do produto é aberta
