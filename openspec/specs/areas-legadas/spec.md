# Áreas legadas da MJ Barbearia

## Purpose

Registrar o estado das rotas `/admin` e `/parceiro`, herdadas da primeira versão e fixas na MJ Barbearia, que ainda existem no código ao lado do painel novo. Documentado em 20/12/2026 a partir do código do commit f16f708.

## Requirements

### Requirement: Basic Auth
As rotas `/admin` e `/parceiro` SHALL exigir Basic Auth com `MJCLUB_ADMIN_USER` e `MJCLUB_ADMIN_PASSWORD`. Em produção sem essas variáveis, MUST responder 401 a todos.

#### Scenario: Pedido de fundo do navegador
- **WHEN** o navegador pré-carrega a rota sem a pessoa abri-la
- **THEN** a resposta é 401 sem abrir a caixa de senha

### Requirement: Sessão de equipe ou parceiro
Depois do Basic Auth, `/admin` SHALL exigir sessão do tipo equipe e `/parceiro` do tipo parceiro. Nenhuma tela atual cria esses tipos de sessão desde a entrada única (ES-0333).

#### Scenario: Acesso após o Basic Auth
- **WHEN** a pessoa passa pelo Basic Auth sem uma dessas sessões
- **THEN** é levada para `/entrar`

### Requirement: Conclusão sem forma de pagamento
A ação de `/admin` SHALL mudar o status do atendimento sem registrar a forma de pagamento, diferente do painel novo.

#### Scenario: Atendimento concluído por essa ação
- **WHEN** um atendimento é concluído pela ação de `/admin`
- **THEN** ele aparece em Custos como sem forma de pagamento
