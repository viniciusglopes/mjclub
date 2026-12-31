# site-produto

> Criada em 31/12/2026 a partir do código da branch claude/mjclub-saas-poc-vo6dg9 (HEAD 10b2916).
> Código: `src/app/(produto)/page.tsx`, `src/app/(produto)/actions.ts`, `src/lib/planos-app.ts`,
> migration `20260915182216_leads_barbearias.sql`.

## Purpose

Página raiz do MJCLUB (`/`): apresenta o sistema para barbearias, lista as barbearias ativas,
mostra o preço por usuário da equipe e recebe o interesse de novas barbearias ("Cadastrar minha
barbearia"), que só registra o contato para retorno comercial.

## Requirements

### Requirement: Vitrine de barbearias ativas
A página do produto SHALL listar as barbearias ativas da plataforma cujo slug seja válido
(formato e lista de slugs reservados), com link para o site de cada uma.

#### Scenario: Barbearia com slug reservado não aparece
- **WHEN** existe uma barbearia ativa cujo slug é reservado ou tem formato inválido
- **THEN** ela não aparece na vitrine da página do produto

### Requirement: Preço por usuário e planos do app
A página SHALL mostrar o preço único por pessoa da equipe definido em `PRECO_POR_USUARIO` e um
simulador de custo. A seção de planos para o cliente final MUST aparecer só quando a lista
`PLANOS_APP` não estiver vazia. As funções do painel da equipe MUST ser omitidas da página quando
`PAINEL_NO_AR` for falso.

#### Scenario: Sem planos de app definidos
- **WHEN** `PLANOS_APP` está vazia (estado atual)
- **THEN** a seção `#planos` mostra apenas o preço por usuário da equipe e o simulador

### Requirement: Registro de interesse de barbearia
O formulário "Cadastrar minha barbearia" SHALL validar nome da barbearia, responsável e cidade
(2 a 80 caracteres), WhatsApp com DDD (10 ou 11 dígitos, aceitando o 55 na frente) e número de
usuários inteiro de 1 a 200, e gravar o lead pelo servidor. A tabela de leads MUST ter RLS ligada
sem nenhuma policy, de modo que visitante e usuário logado não leiam nem escrevam nela pela API.

#### Scenario: Envio válido
- **WHEN** o visitante envia o formulário com dados válidos
- **THEN** o lead é gravado com o hash do IP e o user agent (até 300 caracteres) e a tela mostra a mensagem de sucesso

#### Scenario: Dado inválido
- **WHEN** o WhatsApp tem menos de 10 dígitos
- **THEN** nada é gravado e o formulário volta com os valores digitados e a mensagem "Informe um WhatsApp válido com DDD."

### Requirement: Proteção contra abuso no formulário de interesse
O sistema SHALL guardar o IP apenas como hash SHA-256 com segredo do servidor, limitar a 3 envios
por IP por hora, não gravar duplicado do mesmo WhatsApp em 24 horas e descartar envios que
preencham o campo honeypot `site`, respondendo sucesso nesses dois últimos casos.

#### Scenario: Robô preenche o honeypot
- **WHEN** o campo invisível `site` chega preenchido
- **THEN** a resposta é a mesma de sucesso e nada é gravado

#### Scenario: Quarto envio do mesmo IP na hora
- **WHEN** o mesmo IP já enviou 3 interesses na última hora
- **THEN** o envio é recusado com a mensagem para tentar mais tarde

#### Scenario: Mesmo WhatsApp no mesmo dia
- **WHEN** o WhatsApp já foi registrado nas últimas 24 horas
- **THEN** a tela mostra sucesso e nenhum lead novo é gravado
