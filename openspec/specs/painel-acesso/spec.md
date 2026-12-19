# Acesso ao painel da equipe

## Purpose

Controlar o login da equipe em `/painel`, os papéis e a gestão de acessos. No ar desde 18/12/2026
(ES-0331, commit aab7c09). Documentado em 19/12/2026.

## Requirements

### Requirement: Login da equipe

A equipe SHALL entrar com e-mail e senha do Supabase Auth, por `/entrar` ou `/painel/entrar`. O
middleware SHALL renovar a sessão e levar quem não tem sessão para `/painel/entrar`.

#### Scenario: Visitante abre o painel

- **WHEN** alguém sem sessão da equipe abre `/painel/<slug>`
- **THEN** é levado para `/painel/entrar`

#### Scenario: Auth não configurado

- **WHEN** `SUPABASE_ANON_KEY` ou a URL do Supabase não está definida
- **THEN** `/painel/entrar` avisa que o acesso da equipe ainda não está ativo

### Requirement: Publicação do painel por chave no código

Em produção, com `PAINEL_NO_AR` falso, todo caminho `/painel` SHALL responder 404. O valor atual é
verdadeiro.

#### Scenario: Painel desligado

- **WHEN** `PAINEL_NO_AR` é falso em produção
- **THEN** `/painel/entrar` responde 404

### Requirement: Escolha da barbearia

Depois do login, quem trabalha em uma barbearia ativa SHALL ir direto para ela; quem trabalha em
mais de uma SHALL escolher; quem não está em nenhuma SHALL ver orientação para falar com o dono.

#### Scenario: Uma barbearia

- **WHEN** o login tem acesso ativo a uma só barbearia
- **THEN** o painel dela abre direto

### Requirement: Conferência em toda página e ação

Toda página e ação do painel SHALL conferir o usuário no servidor de Auth, a barbearia ativa e o
acesso ativo em `tenant_members`. Quem não é da barbearia MUST receber 404.

#### Scenario: Funcionário de outra barbearia

- **WHEN** um usuário com sessão abre o painel de barbearia em que não trabalha
- **THEN** recebe 404

### Requirement: Papéis

O sistema SHALL ter os papéis dono, gerente/recepção e barbeiro. Agenda, Vendas, Clientes e Horários
são de todos; Produtos, Serviços, Equipe e Barbearia MUST ser só de dono e gerente; acessos ao
sistema MUST ser só do dono.

#### Scenario: Barbeiro abre Serviços

- **WHEN** um barbeiro abre a página de serviços
- **THEN** é levado para a agenda

#### Scenario: Gerente abre Equipe

- **WHEN** um gerente abre Equipe
- **THEN** vê os profissionais da agenda, mas não a seção "Acessos ao sistema"

### Requirement: Criação de acesso pelo dono

O dono SHALL criar acesso com nome, e-mail e papel. Barbeiro MUST ser ligado a um profissional da
agenda. Para e-mail novo, o sistema SHALL gerar senha provisória de 14 caracteres, mostrada uma vez;
para e-mail já cadastrado, SHALL dar acesso à barbearia mantendo a senha.

#### Scenario: Pessoa já tem login

- **WHEN** o e-mail já existe no MJClub
- **THEN** a pessoa ganha acesso a esta barbearia e nenhuma senha é gerada

### Requirement: Troca obrigatória da senha provisória

Quem está com senha provisória MUST criar outra, com ao menos 8 caracteres, antes de usar o painel.

#### Scenario: Primeiro acesso

- **WHEN** a pessoa entra com a senha provisória
- **THEN** é levada para `/painel/trocar-senha`

### Requirement: Nova senha e desativação

O dono SHALL poder mudar papel, desativar, reativar e gerar nova senha para a equipe. A nova senha
MUST ser recusada para a própria pessoa e para quem também tem acesso em outra barbearia ou em
parceiro.

#### Scenario: Pessoa trabalha em outra barbearia

- **WHEN** o dono pede nova senha para quem tem acesso em outra barbearia
- **THEN** o pedido é recusado e a pessoa precisa trocar a própria senha

### Requirement: Sempre um dono ativo

O banco MUST impedir que a barbearia fique sem dono ativo.

#### Scenario: Último dono

- **WHEN** alguém tenta rebaixar ou desativar o único dono ativo
- **THEN** a mudança é recusada com aviso
