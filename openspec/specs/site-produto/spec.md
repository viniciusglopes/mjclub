# site-produto

> Criado em 24/12/2026 a partir do código da branch claude/mjclub-saas-poc-vo6dg9 (último commit 10b2916).

## Purpose

Página principal do MJClub na raiz do site (`/`): apresenta o produto para barbearias e clientes, mostra a vitrine de barbearias ativas e recebe o interesse de novas barbearias (lead). Código em `src/app/(produto)/` e `src/lib/planos-app.ts`.

## Requirements

### Requirement: Página do produto na raiz
O sistema SHALL servir em `/` a página do MJClub, com seções âncora (como funciona, app, parceiro, barbearias, dúvidas, cadastro), botão "Entrar" no topo apontando para `/entrar` e links para o site de barbearias ativas (`/<slug>`).

#### Scenario: Visitante abre a raiz
- **WHEN** um visitante acessa `/`
- **THEN** vê a página do produto com o botão Entrar no topo e o formulário de cadastro em `#cadastro`

### Requirement: Planos do app para o cliente final só com lista preenchida
A seção de planos do app para o cliente final MUST aparecer apenas quando `PLANOS_APP` tiver itens; hoje a lista está vazia. O preço para a barbearia é por pessoa da equipe com login (`PRECO_POR_USUARIO`). Com `PAINEL_NO_AR = false` a página deixa de prometer as funções do painel.

#### Scenario: Lista de planos vazia
- **WHEN** `PLANOS_APP` está vazio
- **THEN** a seção "Planos para usar o app" não aparece

### Requirement: Registro de interesse de barbearia
A ação `registrarInteresse` SHALL validar nome da barbearia, responsável, cidade (2 a 80 caracteres), WhatsApp com DDD (10 ou 11 dígitos, aceitando o 55 na frente, que é removido) e quantidade de usuários (inteiro de 1 a 200), e gravar o lead em `leads_barbearias` com hash do IP (SHA-256 com segredo do servidor) e user agent truncado em 300 caracteres. Não envia mensagem a ninguém.

#### Scenario: Dados inválidos
- **WHEN** o WhatsApp tem menos de 10 dígitos
- **THEN** o formulário volta com "Informe um WhatsApp válido com DDD." e os valores digitados

#### Scenario: Robô preenche o honeypot
- **WHEN** o campo invisível `site` vem preenchido
- **THEN** a resposta é a mesma de sucesso e nada é gravado

### Requirement: Limites anti-abuso no lead
O sistema MUST recusar mais de 3 envios por hash de IP em 1 hora e MUST tratar o mesmo WhatsApp repetido em 24 horas como sucesso sem gravar duplicado. Falha do banco devolve mensagem amigável e registra o erro no log.

#### Scenario: Quarto envio do mesmo acesso na hora
- **WHEN** já existem 3 leads do mesmo hash de IP na última hora
- **THEN** o envio é recusado com "Recebemos vários cadastros deste acesso agora há pouco. Tente de novo mais tarde."

#### Scenario: Mesmo WhatsApp no mesmo dia
- **WHEN** um lead com o mesmo WhatsApp foi gravado nas últimas 24 horas
- **THEN** a pessoa vê a mensagem de sucesso e nenhuma linha nova é criada
