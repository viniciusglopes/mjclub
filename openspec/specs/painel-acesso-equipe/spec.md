# painel-acesso-equipe Specification

## Purpose
Login da equipe no painel (`/painel`), papéis (Dono, Gerente/recepção, Barbeiro) e
gestão da equipe. Documentado em 01/01/2027 a partir de `src/middleware.ts`,
`src/lib/painel/{session,rules,admin}.ts`, `src/app/painel/actions.ts` e
`supabase/migrations/20261030120000_f2_papeis_e_rls.sql`.

## Requirements

### Requirement: Painel visível conforme chave de publicação
Quando `PAINEL_NO_AR` for `false` em produção, todo `/painel` MUST responder 404. Com
o painel no ar, o middleware SHALL renovar a sessão Supabase e redirecionar para
`/painel/entrar` quem não tem sessão.

#### Scenario: Sem sessão
- **WHEN** alguém sem sessão abre `/painel/mjbarbearia`
- **THEN** é redirecionado para `/painel/entrar`

### Requirement: Login por e-mail e senha com troca obrigatória
O login SHALL usar Supabase Auth (e-mail e senha), com a mesma mensagem para e-mail
inexistente e senha errada. Usuário com `must_change_password` MUST ser levado a
`/painel/trocar-senha`; a nova senha precisa ter ao menos 8 caracteres, ser confirmada
e ser diferente da provisória.

#### Scenario: Primeiro acesso
- **WHEN** a pessoa entra com a senha provisória
- **THEN** é obrigada a trocar a senha antes de usar o painel

### Requirement: Porta única por barbearia
Toda página e ação do painel SHALL passar por `requirePanel(slug)`, que confere o
usuário no servidor de Auth (`getUser`), exige tenant ativo com o slug e vínculo
ativo em `tenant_members`. Quem não é da barbearia MUST receber 404, sem confirmar a
existência do painel. Um login com uma só barbearia entra direto; com várias, escolhe.

#### Scenario: Usuário de outra barbearia
- **WHEN** um usuário logado abre o painel de um tenant em que não trabalha
- **THEN** recebe 404

### Requirement: Permissões por papel
O sistema SHALL aplicar: Dono e Gerente gerenciam cadastros, clientes, produtos,
custos e horários; só o Dono gerencia a equipe; o Barbeiro vê só a própria agenda,
agenda e vende só em nome próprio e MUST NOT editar dados além do status e notas do
atendimento. As mesmas regras MUST ser garantidas de novo no banco por RLS e
triggers (erro 42501 vira "Seu acesso não permite esta ação.").

#### Scenario: Barbeiro tenta reprecificar atendimento
- **WHEN** um barbeiro altera campo do atendimento diferente de status ou notas
- **THEN** o banco recusa com "Barbeiro só altera o status do atendimento."

#### Scenario: Gerente abre a tela de custos
- **WHEN** um gerente abre `/painel/<slug>/custos`
- **THEN** a tela é exibida; um barbeiro seria redirecionado ao início do painel

### Requirement: Gestão da equipe pelo Dono
O Dono SHALL poder adicionar pessoa (nome, e-mail, papel; barbeiro MUST estar ligado a
um profissional da agenda), mudar papel, ativar/desativar e gerar nova senha
provisória. E-mail já existente no MJCLUB só ganha acesso à barbearia, mantendo a
senha. Login novo nasce com senha provisória de 14 caracteres sem ambíguos e
`must_change_password`. A barbearia MUST manter ao menos um Dono ativo. A troca de
senha MUST ser recusada para quem também tem acesso em outra barbearia ou é usuário
de parceiro, e para a própria pessoa (que usa "Trocar senha").

#### Scenario: Pessoa que já trabalha em outra barbearia
- **WHEN** o Dono adiciona um e-mail que já tem perfil
- **THEN** a pessoa entra na equipe com a senha que já usa, sem senha provisória

#### Scenario: Remover o último dono
- **WHEN** a alteração deixaria a barbearia sem dono ativo
- **THEN** o banco recusa com "A barbearia precisa de ao menos um dono ativo."
