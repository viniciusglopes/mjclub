# acesso-cliente

> Criada em 31/12/2026 a partir do código da branch claude/mjclub-saas-poc-vo6dg9 (HEAD 10b2916).
> Código: `src/app/(legado)/entrar/*`, `src/app/(legado)/minha-conta/*`, `src/lib/session.ts`.

## Purpose

Entrada única (`/entrar`) para cliente e equipe e a área "Minha conta" do cliente da MJ
Barbearia (carteirinha, agendamentos e resgates). A sessão de cliente é um cookie assinado,
sem senha nem OTP.

## Requirements

### Requirement: Entrar único por identificação
O formulário de `/entrar` SHALL decidir pelo conteúdo: identificação com `@` é login da equipe
por e-mail e senha (Supabase Auth, redireciona para `/painel`); celular ou CPF é acesso de
cliente. Erro de login da equipe MUST ter a mesma mensagem para e-mail inexistente e senha
errada. Sem `SUPABASE_ANON_KEY` o acesso da equipe SHALL responder que não está ativo.

#### Scenario: E-mail com senha errada
- **WHEN** alguém entra com e-mail e senha incorretos
- **THEN** a tela mostra "E-mail ou senha incorretos."

### Requirement: Acesso do cliente com confirmação cruzada
O cliente SHALL ser procurado na MJ (tenant legado) primeiro pelo celular (10 ou 11 dígitos,
aceitando o 55 na frente) e depois pelo CPF válido. Quem entra por um dado MUST confirmar os 4
últimos números do outro (entrou por celular, confirma o CPF; entrou por CPF, confirma o
celular). Cadastro sem o outro dado MUST ser recusado. O CPF não vai para o cookie.

#### Scenario: Entrada pelo celular
- **WHEN** o cliente informa um celular cadastrado sem a confirmação
- **THEN** a tela pede "4 últimos números do seu CPF"

#### Scenario: Confirmação errada
- **WHEN** os 4 números não conferem
- **THEN** a tela mostra "Não confere com o cadastro." e nenhuma sessão é criada

#### Scenario: Número não encontrado
- **WHEN** nem celular nem CPF existem na base
- **THEN** a tela orienta usar o celular do agendamento ou falar com a barbearia

### Requirement: Limite de tentativas
O `/entrar` SHALL limitar a 10 tentativas por IP em 10 minutos, usando o último IP de
`x-forwarded-for` (o que o proxy acrescenta), com o contador em memória do processo.

#### Scenario: Varredura de números
- **WHEN** o mesmo IP faz a 11ª tentativa na janela
- **THEN** a resposta é "Muitas tentativas. Espere alguns minutos e tente de novo."

### Requirement: Sessão assinada de cliente
A sessão SHALL ser um cookie `httpOnly`, `sameSite=lax`, válido por 30 dias, assinado com HMAC
SHA-256 usando `POC_SESSION_SECRET`. Em produção sem essa variável a requisição MUST falhar em vez
de usar o segredo de desenvolvimento. Cookie com assinatura inválida SHALL ser ignorado.

#### Scenario: Cookie adulterado
- **WHEN** o conteúdo do cookie é alterado sem refazer a assinatura
- **THEN** o sistema trata como sem sessão

### Requirement: Minha conta
`/minha-conta` SHALL exigir sessão de cliente ou membro (senão vai para `/entrar`) e mostrar a
carteirinha e o plano (assinatura online ou plano lançado no balcão), os agendamentos pelo
celular, os benefícios e os resgates da assinatura. "Sair" MUST apagar o cookie e voltar à raiz.

#### Scenario: Sem sessão
- **WHEN** alguém abre `/minha-conta` sem cookie válido
- **THEN** é redirecionado para `/entrar`
