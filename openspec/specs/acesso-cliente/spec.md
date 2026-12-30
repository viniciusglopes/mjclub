# acesso-cliente

> Documentado em 28/12/2026 a partir do commit 10b2916.
> Código: `src/app/(legado)/entrar/`, `src/lib/session.ts`.

## Purpose

Um único "Entrar" em `/entrar` para cliente e equipe: e-mail leva ao painel da equipe (Supabase Auth); celular ou CPF abre a conta do cliente na barbearia legada. Define também a sessão por cookie assinado usada nas áreas legadas.

## Requirements

### Requirement: Roteamento pelo identificador

O sistema SHALL tratar identificador com `@` como login da equipe (e-mail + senha via Supabase Auth, redirecionando para `/painel`) e qualquer outro como celular ou CPF de cliente. Para e-mail inexistente ou senha errada a resposta MUST ser a mesma: "E-mail ou senha incorretos."

#### Scenario: Equipe entra pelo Entrar único
- **WHEN** alguém informa um e-mail e a senha correta
- **THEN** a sessão do Supabase é criada e a pessoa vai para `/painel`

#### Scenario: Ambiente sem chave pública do Supabase
- **WHEN** `SUPABASE_ANON_KEY` não está configurada e alguém tenta entrar por e-mail
- **THEN** recebe "O acesso da equipe não está ativo neste ambiente."

### Requirement: Cliente confirma com o outro dado

O cliente SHALL ser procurado na barbearia legada primeiro como celular (aceitando 55 na frente) e depois como CPF válido. Quem entra por um dado MUST confirmar os 4 últimos dígitos do outro (CPF se entrou pelo celular, celular se entrou pelo CPF). Sem o outro dado cadastrado, o acesso é negado pedindo que a barbearia complete o cadastro. O CPF não vai para o cookie.

#### Scenario: Celular correto, confirmação errada
- **WHEN** o cliente informa um celular cadastrado e 4 dígitos que não batem com o CPF
- **THEN** o campo de confirmação mostra "Não confere com o cadastro." e não há sessão

#### Scenario: Número desconhecido
- **WHEN** o número não corresponde a nenhum cliente
- **THEN** a tela informa que não achou o número e orienta a usar o celular do agendamento

### Requirement: Limite de tentativas

O sistema SHALL limitar a 10 tentativas por IP em 10 minutos (IP tirado do último item de `x-forwarded-for`, mantido em memória do processo).

#### Scenario: Varredura de números
- **WHEN** o mesmo IP faz a 11ª tentativa em 10 minutos
- **THEN** recebe "Muitas tentativas. Espere alguns minutos e tente de novo."

### Requirement: Cookie de sessão assinado

A sessão das áreas legadas SHALL ser um cookie `httpOnly` (`mjclub_poc_session`, 30 dias, `secure` em produção) assinado com HMAC-SHA256 usando `POC_SESSION_SECRET`. Em produção, sem essa variável, a requisição MUST falhar em vez de usar o segredo de desenvolvimento. Assinatura inválida equivale a sem sessão.

#### Scenario: Cookie adulterado
- **WHEN** o conteúdo do cookie é alterado sem nova assinatura válida
- **THEN** o sistema trata o visitante como não logado
