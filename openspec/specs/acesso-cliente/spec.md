# acesso-cliente

> Criado em 24/12/2026 a partir do código da branch claude/mjclub-saas-poc-vo6dg9 (último commit 10b2916).

## Purpose

Entrada única em `/entrar` (cliente e equipe) e área do cliente em `/minha-conta`, ainda presas ao tenant legado (MJ). Inclui a sessão da POC (cookie assinado) e as áreas legadas `/admin` e `/parceiro`. Código em `src/app/(legado)/`, `src/lib/session.ts` e `src/middleware.ts`.

## Requirements

### Requirement: Um Entrar para cliente e equipe
A ação `entrar` SHALL decidir pelo conteúdo do campo: com `@` trata como e-mail da equipe e faz login por senha no Supabase Auth (levando a `/painel`); sem `@` trata como celular ou CPF do cliente. E-mail inexistente e senha errada recebem a mesma resposta.

#### Scenario: Equipe entra pelo /entrar
- **WHEN** alguém informa e-mail e senha corretos
- **THEN** a sessão do Supabase é criada e a pessoa vai para `/painel`

### Requirement: Cliente confirma com dado cruzado
Para cliente, o sistema SHALL aceitar celular com DDD (removendo 55 na frente) ou CPF válido, procurar primeiro como celular e depois como CPF no tenant legado, e MUST exigir os 4 últimos dígitos do outro dado (CPF se entrou por celular, celular se entrou por CPF) antes de abrir a sessão. O CPF não vai para o cookie.

#### Scenario: Cadastro sem o segundo dado
- **WHEN** o cliente encontrado não tem CPF nem celular para conferir
- **THEN** recebe "Seu cadastro está incompleto. Peça à barbearia para completar com celular e CPF."

#### Scenario: Confirmação errada
- **WHEN** os 4 dígitos não conferem
- **THEN** o campo de confirmação mostra "Não confere com o cadastro." e nenhuma sessão é criada

### Requirement: Limite de tentativas por IP
O `/entrar` MUST recusar mais de 10 tentativas por IP em 10 minutos (contagem em memória do processo; IP lido do fim de `x-forwarded-for`).

#### Scenario: Varredura de números
- **WHEN** o mesmo IP faz a 11ª tentativa em 10 minutos
- **THEN** recebe "Muitas tentativas. Espere alguns minutos e tente de novo."

### Requirement: Sessão da POC assinada
A sessão de cliente/membro SHALL ser um cookie httpOnly `mjclub_poc_session` assinado com HMAC-SHA256 por `POC_SESSION_SECRET`, válido por 30 dias. Em produção, sem a variável, a requisição falha em vez de usar segredo fixo.

#### Scenario: Cookie adulterado
- **WHEN** a assinatura do cookie não confere
- **THEN** a pessoa é tratada como sem sessão

### Requirement: Minha conta
`/minha-conta` SHALL exigir sessão de cliente ou membro (senão vai para `/entrar`) e mostrar carteirinha do plano online ou do plano de balcão, agendamentos pelo celular, parceiros, ofertas e resgates do membro.

#### Scenario: Cliente cadastrado só no balcão
- **WHEN** um cliente sem perfil online, com plano lançado no painel, entra
- **THEN** vê a carteirinha do plano de balcão e seus agendamentos pelo celular

### Requirement: Áreas legadas atrás de Basic Auth
`/admin` e `/parceiro` MUST exigir Basic Auth (`MJCLUB_ADMIN_USER`/`MJCLUB_ADMIN_PASSWORD`, comparação por digest SHA-256); em produção sem as variáveis o acesso é negado. Pedido de fundo (prefetch, `Sec-Fetch-Mode` diferente de `navigate`) recebe 401 sem `WWW-Authenticate`. Além disso as páginas exigem sessão `staff` (admin) ou `partner` (parceiro), senão redirecionam para `/entrar`.

#### Scenario: Prefetch do link do rodapé
- **WHEN** o navegador pré-carrega `/admin` a partir do site da barbearia
- **THEN** recebe 401 sem cabeçalho de autenticação e nenhuma caixa de senha aparece

#### Scenario: Sem sessão de equipe legada
- **WHEN** alguém passa do Basic Auth mas não tem sessão `staff`
- **THEN** `/admin` redireciona para `/entrar`
