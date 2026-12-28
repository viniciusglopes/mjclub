# site-produto

> Documentado em 28/12/2026 a partir do commit 10b2916 (estado da branch claude/mjclub-saas-poc-vo6dg9).
> Código: `src/app/(produto)/`, `src/lib/planos-app.ts`, `supabase/migrations/20260915182216_leads_barbearias.sql`.

## Purpose

Página do produto MJClub na raiz (`/`): apresenta o app, o programa de parceiros e a oferta para barbearias, mostra uma vitrine com barbearias reais do banco e recebe o interesse de barbearias ("Cadastrar minha barbearia").

## Requirements

### Requirement: Vitrine resiliente ao banco

A página `/` SHALL ser renderizada a cada requisição e ler as barbearias ativas do banco, descartando as de slug inválido ou reservado e carregando os planos de até 6 delas. Se a leitura falhar ou não responder em 2500 ms, a página MUST abrir mesmo assim, sem a vitrine.

#### Scenario: Banco fora do ar
- **WHEN** o visitante abre `/` e o banco não responde em 2,5 s
- **THEN** a página é exibida sem a lista de barbearias e o erro vai só para o log do servidor

#### Scenario: Barbearia de exemplo
- **WHEN** existe ao menos uma barbearia ativa com planos
- **THEN** a seção de planos usa essa barbearia como exemplo e leva a `/<slug>/clube?plano=<id>#assinar`

### Requirement: Conteúdo condicionado por chave no código

A seção "Planos para usar o app" SHALL aparecer só quando `PLANOS_APP` tiver itens (hoje vazia). As promessas e a tela do painel da equipe SHALL aparecer só quando `PAINEL_NO_AR` for verdadeiro (hoje `true`). O preço exibido para a barbearia é por usuário da equipe (`PRECO_POR_USUARIO`).

#### Scenario: Lista de planos vazia
- **WHEN** `PLANOS_APP` está vazia
- **THEN** a página não mostra planos de app para o cliente final

### Requirement: Registro de interesse de barbearia

O formulário "Cadastrar minha barbearia" SHALL validar nome da barbearia, responsável e cidade (2 a 80 caracteres), WhatsApp com DDD (10 ou 11 dígitos, aceitando o 55 na frente) e número de usuários (inteiro de 1 a 200) e gravar o lead pelo servidor. O IP MUST ser guardado só como hash SHA-256 com segredo do servidor (`POC_SESSION_SECRET`). A tabela `leads` tem RLS ligada e nenhuma policy: `anon` e `authenticated` não leem nem gravam.

#### Scenario: Robô preenche o honeypot
- **WHEN** o campo invisível `site` vem preenchido
- **THEN** a resposta é a mesma mensagem de sucesso e nada é gravado

#### Scenario: Limite por IP
- **WHEN** o mesmo IP já enviou 3 interesses na última hora
- **THEN** o envio é recusado com aviso para tentar mais tarde

#### Scenario: Mesmo WhatsApp no mesmo dia
- **WHEN** já existe lead com o mesmo WhatsApp nas últimas 24 h
- **THEN** o visitante recebe sucesso e nenhum registro duplicado é criado

#### Scenario: Falha ao gravar
- **WHEN** o banco devolve erro ao contar ou gravar
- **THEN** o visitante vê "Não conseguimos registrar agora" e os campos voltam preenchidos
