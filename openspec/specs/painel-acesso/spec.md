# Acesso da equipe ao painel

## Purpose

Definir como dono, gerente e barbeiro entram no painel, a que barbearia têm acesso e como o dono concede, altera e retira acessos. Documentado em 20/12/2026 a partir do código do commit f16f708.

## Requirements

### Requirement: Login por e-mail e senha
A equipe SHALL entrar com e-mail e senha do Supabase Auth, por `/painel/entrar` ou `/entrar`. A resposta MUST ser a mesma para e-mail inexistente e senha errada.

#### Scenario: Credenciais erradas
- **WHEN** o e-mail não existe ou a senha está errada
- **THEN** a tela mostra "E-mail ou senha incorretos."

#### Scenario: Ambiente sem SUPABASE_ANON_KEY
- **WHEN** a variável `SUPABASE_ANON_KEY` não está definida
- **THEN** a tela avisa que o acesso da equipe não está ativo neste ambiente

### Requirement: Sessão conferida a cada página e ação
Toda página e ação de `/painel/<slug>` SHALL conferir o usuário no servidor de Auth, a barbearia ativa e o vínculo ativo em `tenant_members`. O cookie de sessão MUST ser `httpOnly` e, quando o acesso é por HTTPS, `secure`.

#### Scenario: Sem sessão
- **WHEN** alguém sem sessão abre uma página do painel
- **THEN** é levado para `/painel/entrar`

#### Scenario: Pessoa de outra barbearia
- **WHEN** o usuário não tem vínculo ativo com a barbearia do endereço
- **THEN** recebe 404, sem confirmação de que o painel existe

### Requirement: Escolha da barbearia
A página `/painel` SHALL levar direto à barbearia quando o login tem uma só e mostrar a lista quando tem mais de uma.

#### Scenario: Login sem barbearia
- **WHEN** o usuário não tem vínculo ativo com nenhuma barbearia ativa
- **THEN** a página orienta a pedir a liberação ao dono

### Requirement: Papéis
O sistema SHALL ter três papéis. Dono: tudo, inclusive acessos e CPF completo. Gerente: gestão, custos e clientes, sem acessos e com CPF mascarado. Barbeiro: própria agenda, próprias vendas, clientes mascarados e consulta dos próprios horários. As ações MUST conferir o papel no servidor, e a RLS confere de novo.

#### Scenario: Ação fora do papel
- **WHEN** alguém envia uma ação que o papel não permite
- **THEN** recebe "Seu acesso não permite esta ação." e nada é gravado

### Requirement: Criação de acessos pelo dono
Somente o dono SHALL criar acessos, informando nome, e-mail, papel e, para barbeiro, o profissional da agenda. Sem login anterior, o sistema cria um com senha provisória mostrada ao dono.

#### Scenario: Pessoa nova
- **WHEN** o e-mail ainda não tem perfil
- **THEN** o login é criado e a senha provisória aparece na tela para o dono repassar

#### Scenario: Pessoa que já tem login
- **WHEN** o e-mail já tem perfil no MJClub
- **THEN** ela ganha acesso a esta barbearia e a senha atual é mantida

### Requirement: Primeiro acesso troca a senha
Quem entra com senha provisória MUST criar outra antes de usar o painel, com ao menos 8 caracteres e repetida igual.

#### Scenario: Senha provisória em uso
- **WHEN** o usuário com troca pendente abre qualquer página da barbearia
- **THEN** é levado para `/painel/trocar-senha`

### Requirement: Alterar e desativar acessos
O dono SHALL mudar papel, desativar ou reativar acessos e gerar nova senha provisória. A barbearia MUST ter sempre ao menos um dono ativo, garantido por trigger no banco.

#### Scenario: Último dono
- **WHEN** alguém tenta rebaixar ou desativar o único dono ativo
- **THEN** o banco recusa a mudança

#### Scenario: Senha de quem atua em outro lugar
- **WHEN** o dono pede nova senha para quem também tem vínculo com outra barbearia ou com um parceiro
- **THEN** o sistema recusa e a própria pessoa precisa trocar a senha

### Requirement: Primeiro dono por script
O primeiro dono de uma barbearia SHALL ser criado pelo script `scripts/criar-dono.ts`, que mostra a senha provisória só no terminal.

#### Scenario: Dono que já tem login
- **WHEN** o script recebe um e-mail que já tem perfil
- **THEN** ele cria ou reativa o vínculo de dono e mantém a senha
