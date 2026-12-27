# site-produto

## Purpose

Página do MJCLUB na raiz do site (`/`), voltada para donos de barbearia: apresenta o produto,
o preço por usuário da equipe e recolhe o interesse de novas barbearias. Documentado em
26/12/2026 a partir do código no commit 10b2916 (`src/app/(produto)/`, `src/lib/planos-app.ts`).

## Requirements

### Requirement: Preço por usuário e planos do cliente final

A página MUST exibir o preço único por pessoa da equipe definido em `PRECO_POR_USUARIO` e um
simulador de valor por número de usuários. A seção de planos para o cliente final MUST aparecer
somente quando a lista `PLANOS_APP` não estiver vazia.

#### Scenario: Sem planos de app definidos

- **WHEN** `PLANOS_APP` está vazio
- **THEN** a página não mostra planos para o cliente final e mostra apenas o preço por usuário da equipe

### Requirement: Promessa do painel condicionada a PAINEL_NO_AR

Quando a constante `PAINEL_NO_AR` for falsa, a página SHALL deixar de listar as funções e a tela
do painel da equipe.

#### Scenario: Painel desligado

- **WHEN** `PAINEL_NO_AR` é `false`
- **THEN** os itens marcados como do painel são filtrados da página

### Requirement: Cadastro de interesse da barbearia

O formulário "Cadastrar minha barbearia" MUST validar nome da barbearia, responsável e cidade
(2 a 80 caracteres), WhatsApp com DDD (10 ou 11 dígitos, aceitando o prefixo 55) e número de
usuários inteiro de 1 a 200, e gravar um lead na plataforma. O IP MUST ser guardado só como hash
com segredo do servidor. O sistema MUST limitar a 3 envios por IP por hora e MUST NOT gravar
duplicado do mesmo WhatsApp em 24 horas (responde sucesso sem gravar).

#### Scenario: Robô preenche o honeypot

- **WHEN** o campo invisível `site` vem preenchido
- **THEN** a resposta é a mesma mensagem de sucesso e nada é gravado

#### Scenario: Quarto envio do mesmo IP na hora

- **WHEN** o mesmo IP já enviou 3 cadastros na última hora
- **THEN** o envio é recusado com mensagem para tentar mais tarde e os valores digitados voltam ao formulário

#### Scenario: Falha ao gravar

- **WHEN** a gravação do lead lança erro
- **THEN** o erro vai para o log e a pessoa recebe mensagem amigável para tentar de novo em alguns minutos

### Requirement: Botão Entrar no topo

A página do produto SHALL ter um link "Entrar" no topo apontando para `/entrar`
(comportamento presente no commit 10b2916, ES-0353).

#### Scenario: Visitante quer entrar

- **WHEN** o visitante clica em Entrar no topo da página principal
- **THEN** é levado para `/entrar`
