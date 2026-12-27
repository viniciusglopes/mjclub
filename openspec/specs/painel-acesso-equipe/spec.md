# painel-acesso-equipe

## Purpose

Login da equipe no painel `/painel` (Supabase Auth), papéis por barbearia (Dono, Gerente/recepção,
Barbeiro) e gestão da equipe. Documentado em 26/12/2026 a partir do commit 10b2916
(`src/middleware.ts`, `src/lib/painel/session.ts`, `src/lib/painel/admin.ts`,
`src/lib/painel/rules.ts`, `src/app/painel/`, migration `20261030120000_f2_papeis_e_rls.sql`).

## Requirements

### Requirement: Painel atrás de sessão do Supabase

O middleware MUST renovar a sessão do Supabase em `/painel/*` e redirecionar para `/painel/entrar`
quem não tem sessão. Em produção, com `PAINEL_NO_AR` falso, `/painel/*` MUST responder 404. Sem
`SUPABASE_ANON_KEY` configurada o middleware não intervém e o login fica indisponível.

#### Scenario: Sem sessão

- **WHEN** alguém abre `/painel/mjbarbearia` sem cookie de sessão
- **THEN** é redirecionado para `/painel/entrar`

### Requirement: Porta de toda página e ação do painel

Toda página e ação do painel MUST conferir o usuário no servidor de Auth (`getUser`), exigir troca
de senha quando `must_change_password` estiver marcado, e exigir vínculo ativo em `tenant_members`
com barbearia ativa do slug. Quem não é da barbearia MUST receber 404 (não "sem permissão").
As consultas MUST usar a sessão do usuário, para a RLS valer.

#### Scenario: Login de outra barbearia

- **WHEN** um usuário da barbearia A abre `/painel/<slug-da-B>`
- **THEN** recebe 404

#### Scenario: Senha provisória

- **WHEN** o usuário ainda tem `must_change_password`
- **THEN** é levado para `/painel/trocar-senha` antes de qualquer página

### Requirement: Escolha da barbearia

`/painel` MUST levar direto à barbearia quando o login tem uma só; com várias, MUST listar para
escolher; sem nenhuma, MUST orientar a pedir acesso ao dono.

#### Scenario: Login em duas barbearias

- **WHEN** o usuário é membro ativo de duas barbearias ativas
- **THEN** vê a lista com nome e papel de cada uma

### Requirement: Menu e páginas por papel

Agenda, Vendas, Clientes e Horários MUST aparecer para todos os papéis; Custos, Produtos, Serviços,
Equipe e Barbearia MUST aparecer e abrir só para Dono e Gerente (os demais são redirecionados para
a agenda). Telefone completo do cliente MUST ser visível só a Dono e Gerente; CPF completo só ao
Dono (os outros veem mascarado).

#### Scenario: Barbeiro abre Custos pela URL

- **WHEN** um barbeiro acessa `/painel/<slug>/custos`
- **THEN** é redirecionado para `/painel/<slug>`

### Requirement: Gestão da equipe pelo Dono

Só o Dono MUST poder adicionar membro, mudar papel ou ativação e gerar nova senha. Barbeiro MUST
estar ligado a um profissional da agenda. E-mail que já tem login entra na barbearia com a mesma
senha; e-mail novo ganha login com senha provisória de 14 caracteres sem ambíguos, mostrada uma vez
e trocada no primeiro acesso. A troca de senha por terceiro MUST ser recusada se a pessoa estiver em
outra barbearia ou for usuária de parceiro. A barbearia MUST manter ao menos um dono ativo
(garantido no banco).

#### Scenario: Resetar senha de quem trabalha em outra barbearia

- **WHEN** o Dono pede nova senha para alguém que também é membro de outro tenant
- **THEN** a ação é recusada e a pessoa precisa trocar a própria senha

#### Scenario: Remover o último dono

- **WHEN** uma alteração deixaria a barbearia sem dono ativo
- **THEN** o banco recusa com "A barbearia precisa de ao menos um dono ativo."

### Requirement: Troca da própria senha

A nova senha MUST ter ao menos 8 caracteres, ser confirmada e diferente da provisória; ao trocar,
`must_change_password` é desmarcado.

#### Scenario: Mesma senha provisória

- **WHEN** a pessoa repete a senha provisória
- **THEN** recebe "Escolha uma senha diferente da provisória."
