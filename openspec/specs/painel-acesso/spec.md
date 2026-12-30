# painel-acesso

> Documentado em 28/12/2026 a partir do commit 10b2916.
> Código: `src/middleware.ts`, `src/lib/painel/session.ts`, `src/lib/painel/rules.ts`, `src/app/painel/page.tsx`, `src/app/painel/entrar/`, `src/app/painel/trocar-senha/`, `src/app/painel/[slug]/layout.tsx`, `src/app/painel/actions.ts`, `supabase/migrations/20261030120000_f2_papeis_e_rls.sql`.

## Purpose

Login da equipe da barbearia (Supabase Auth com e-mail e senha), escolha da barbearia, troca de senha provisória e controle por papel (Dono, Gerente/recepção, Barbeiro) em todas as telas e ações de `/painel/<slug>`.

## Requirements

### Requirement: Painel publicado por chave

Em produção, se `PAINEL_NO_AR` for falso, toda rota `/painel` SHALL responder 404. Com o painel no ar, o middleware renova a sessão do Supabase e redireciona para `/painel/entrar` quem não tem sessão.

#### Scenario: Sem sessão
- **WHEN** alguém sem sessão abre `/painel/mj`
- **THEN** é redirecionado para `/painel/entrar`

### Requirement: Porta de toda página e ação

Toda página e ação do painel SHALL conferir o usuário no servidor de Auth (`getUser`), mandar para `/painel/trocar-senha` quem tem `must_change_password`, exigir barbearia ativa com o slug e vínculo ativo em `tenant_members`. Quem não é da barbearia MUST receber 404, não "sem permissão". A RLS do banco confere de novo.

#### Scenario: Login de outra barbearia
- **WHEN** um usuário da barbearia A abre `/painel/<slug-b>`
- **THEN** recebe 404

### Requirement: Escolha da barbearia

`/painel` SHALL levar direto à barbearia quando o login tem uma só; com várias, lista para escolher; sem nenhuma, pede que o dono libere o acesso.

#### Scenario: Login com uma barbearia
- **WHEN** o usuário está ligado a exatamente uma barbearia ativa
- **THEN** é redirecionado para `/painel/<slug>`

### Requirement: Troca de senha

A troca de senha SHALL exigir ao menos 8 caracteres, confirmação igual e senha diferente da provisória, e limpar `must_change_password`.

#### Scenario: Reuso da provisória
- **WHEN** a pessoa tenta salvar a mesma senha provisória
- **THEN** recebe "Escolha uma senha diferente da provisória."

### Requirement: Papéis e menu

Dono e gerente (`canManage`) SHALL ver Agenda, Vendas, Clientes, Horários, Custos, Produtos, Serviços, Equipe e Barbearia; o barbeiro vê só Agenda, Vendas, Clientes e Horários. Páginas de gestão abertas por barbeiro redirecionam para a agenda e as ações respondem "Seu acesso não permite esta ação." Telefone completo só para dono e gerente; CPF completo só para o dono.

#### Scenario: Barbeiro abre Custos
- **WHEN** um barbeiro acessa `/painel/<slug>/custos`
- **THEN** é redirecionado para `/painel/<slug>`

### Requirement: Gestão de equipe pelo dono

Só o dono SHALL adicionar, alterar papel, desativar e redefinir senha de membros. Login novo nasce com senha provisória de 14 caracteres sem ambiguidade, exibida uma vez, e troca obrigatória no primeiro acesso; e-mail que já tem login só ganha acesso à barbearia. Barbeiro precisa estar ligado a um profissional da agenda. O banco MUST impedir que a barbearia fique sem dono ativo. A senha de quem também tem acesso em outra barbearia não é redefinida pelo dono.

#### Scenario: Rebaixar o último dono
- **WHEN** o único dono ativo tenta mudar o próprio papel ou se desativar
- **THEN** o banco recusa com "A barbearia precisa de ao menos um dono ativo."

#### Scenario: Redefinir senha de quem está em outra barbearia
- **WHEN** o dono pede nova senha para alguém com acesso em outro tenant
- **THEN** recebe aviso de que a própria pessoa precisa trocar a senha
