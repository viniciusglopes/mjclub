# Entrada e conta do cliente

## Purpose

Dar ao cliente da MJ Barbearia um acesso sem senha aos próprios horários, histórico e carteirinha, e reunir em uma só tela a entrada de clientes e da equipe. Documentado em 20/12/2026 a partir do código do commit f16f708.

## Requirements

### Requirement: Entrada única
A página `/entrar` SHALL ter um campo para celular, CPF ou e-mail. Com e-mail, pede senha e abre o painel da equipe. Com celular ou CPF, abre a conta do cliente.

#### Scenario: Identificação com arroba
- **WHEN** o texto informado contém `@`
- **THEN** a entrada é tratada como acesso da equipe

### Requirement: Confirmação com o outro dado
Quem entra pelo celular MUST confirmar os 4 últimos números do CPF, e quem entra pelo CPF os 4 últimos do celular. O CPF não é gravado no cookie de sessão.

#### Scenario: Cadastro incompleto
- **WHEN** o cadastro não tem o outro dado para conferir
- **THEN** a entrada é recusada e a pessoa é orientada a completar o cadastro na barbearia

#### Scenario: Confirmação errada
- **WHEN** os 4 números não conferem
- **THEN** a tela mostra "Não confere com o cadastro." e a sessão não é aberta

### Requirement: Limite de tentativas
O sistema SHALL aceitar até 10 tentativas por IP a cada 10 minutos em `/entrar`. A contagem fica na memória do processo e recomeça quando ele reinicia.

#### Scenario: Limite passado
- **WHEN** o mesmo IP passa de 10 tentativas em 10 minutos
- **THEN** a tela pede para esperar alguns minutos

### Requirement: Minha conta
A página `/minha-conta` SHALL mostrar carteirinha, próximos horários e histórico do celular da sessão na MJ Barbearia. Sem sessão de cliente, MUST levar para `/entrar`.

#### Scenario: Cliente do balcão
- **WHEN** o cliente tem plano lançado pelo painel
- **THEN** a carteirinha aparece com o código e a validade

#### Scenario: Cliente sem plano
- **WHEN** não há plano ativo
- **THEN** a página oferece os planos da barbearia

### Requirement: Sessão em cookie assinado
A sessão do cliente SHALL durar 30 dias em cookie `httpOnly` assinado com `POC_SESSION_SECRET`. Em produção, sem essa variável, o sistema MUST falhar em vez de usar um segredo público.

#### Scenario: Cookie adulterado
- **WHEN** a assinatura do cookie não confere
- **THEN** a pessoa é tratada como não conectada
