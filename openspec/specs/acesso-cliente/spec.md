# acesso-cliente Specification

## Purpose
Entrada única em `/entrar` (cliente por celular ou CPF; equipe por e-mail e senha),
sessão do cliente e área "Minha conta". Ainda presa à barbearia legado
(`MJCLUB_TENANT_ID` ou o tenant do seed). Documentado em 01/01/2027 a partir de
`src/app/(legado)/entrar`, `src/app/(legado)/minha-conta` e `src/lib/session.ts`.

## Requirements

### Requirement: Um campo de entrada para cliente e equipe
O sistema SHALL tratar a identificação com `@` como e-mail da equipe (login Supabase
Auth com senha, redirecionando para `/painel`) e qualquer outra como celular ou CPF de
cliente. Para a equipe, e-mail inexistente e senha errada MUST ter a mesma resposta.

#### Scenario: Equipe entra por e-mail
- **WHEN** a identificação é um e-mail válido e a senha confere
- **THEN** a sessão do Supabase é criada e a pessoa vai para `/painel`

#### Scenario: Ambiente sem login da equipe
- **WHEN** `SUPABASE_ANON_KEY` não está configurada
- **THEN** a tela informa que o acesso da equipe não está ativo neste ambiente

### Requirement: Cliente confirma dado cruzado
O cliente SHALL ser procurado no cadastro da barbearia legado pelo celular (aceitando
prefixo 55) e depois pelo CPF (dígitos verificadores válidos). Para abrir a conta, o
sistema MUST pedir os 4 últimos dígitos do OUTRO dado (CPF se entrou por celular,
celular se entrou por CPF); cadastro sem o outro dado não entra. O CPF MUST NOT ir
para o cookie.

#### Scenario: Entrada por celular
- **WHEN** o celular existe no cadastro
- **THEN** a tela pede os 4 últimos números do CPF antes de abrir a conta

#### Scenario: Confirmação errada
- **WHEN** os 4 dígitos não conferem
- **THEN** a tela mostra "Não confere com o cadastro." e não cria sessão

#### Scenario: Número desconhecido
- **WHEN** nem o celular nem o CPF são encontrados
- **THEN** a tela orienta a usar o celular do agendamento ou falar com a barbearia

### Requirement: Limite de tentativas por IP
O `/entrar` SHALL aceitar no máximo 10 tentativas por IP a cada 10 minutos (contagem
em memória do processo, IP tomado do último item de `x-forwarded-for`).

#### Scenario: Varredura de números
- **WHEN** o mesmo IP faz a 11ª tentativa em 10 minutos
- **THEN** recebe "Muitas tentativas. Espere alguns minutos e tente de novo."

### Requirement: Sessão do cliente em cookie assinado
A sessão SHALL ser um cookie httpOnly `mjclub_poc_session` assinado com HMAC-SHA256
usando `POC_SESSION_SECRET`, válido por 30 dias. Em produção, sem a variável, MUST
falhar em vez de usar o segredo de desenvolvimento. Esta sessão não é autenticação
forte (sem OTP).

#### Scenario: Cookie adulterado
- **WHEN** o payload do cookie não confere com a assinatura
- **THEN** a sessão é ignorada

### Requirement: Minha conta
`/minha-conta` SHALL exigir sessão de cliente ou membro (senão redireciona para
`/entrar`) e permite gerar código de resgate e sair (apaga o cookie e volta para `/`).

#### Scenario: Sem sessão
- **WHEN** alguém abre `/minha-conta` sem sessão de cliente
- **THEN** é redirecionado para `/entrar`
