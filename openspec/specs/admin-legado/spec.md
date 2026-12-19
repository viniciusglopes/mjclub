# Painel antigo da MJ

## Purpose

Descrever a proteção e o estado de `/admin`, o painel da demonstração, e a proteção comum a
`/parceiro`. O painel atual da equipe é `/painel`. Documentado em 19/12/2026 a partir dos commits
06ecb2a e 0df0379.

## Requirements

### Requirement: Basic Auth nas áreas antigas

`/admin` e `/parceiro` SHALL exigir usuário e senha de `MJCLUB_ADMIN_USER` e `MJCLUB_ADMIN_PASSWORD`.
Sem essas variáveis, em produção MUST responder 401; em desenvolvimento o acesso é liberado.

#### Scenario: Produção sem credenciais configuradas

- **WHEN** as variáveis não existem em produção
- **THEN** `/admin` responde 401 para todos

### Requirement: Navegador não pede senha sozinho

Pedido de fundo sem credencial SHALL receber 401 sem o cabeçalho que abre a caixa de senha.

#### Scenario: Pré-carregamento de link

- **WHEN** o navegador pré-carrega `/parceiro` a partir do site
- **THEN** nenhuma caixa de senha aparece para o visitante

### Requirement: Sessão de equipe antiga

Além do Basic Auth, `/admin` SHALL exigir a sessão antiga de equipe. Desde o commit 06ecb2a nenhuma
tela cria essa sessão: só cookies emitidos antes da mudança, válidos por até 30 dias, ainda abrem o
painel antigo.

#### Scenario: Sem cookie antigo

- **WHEN** alguém passa pelo Basic Auth sem a sessão antiga de equipe
- **THEN** é levado para `/entrar`, onde o e-mail da equipe abre `/painel`

### Requirement: Conteúdo do painel antigo

Para quem ainda tem a sessão, `/admin` SHALL mostrar a agenda da MJ por dia, previsão de caixa,
receita dos planos assinados pelo site, tabela de serviços e membros dessas assinaturas, e permitir
marcar atendido, não veio e cancelado.

#### Scenario: Mudar situação

- **WHEN** a equipe marca um atendimento como atendido
- **THEN** a situação é gravada e a agenda é atualizada
