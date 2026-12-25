# painel-acesso-equipe

> Criado em 24/12/2026 a partir do código da branch claude/mjclub-saas-poc-vo6dg9 (último commit 10b2916).

## Purpose

Login da equipe da barbearia (Supabase Auth com e-mail e senha), troca de senha provisória, escolha da barbearia, porta de acesso por papel e gestão da equipe em `/painel`. Código em `src/app/painel/`, `src/lib/painel/session.ts`, `src/lib/painel/admin.ts`, `src/lib/painel/rules.ts` e `src/middleware.ts`.

## Requirements

### Requirement: Painel publicado por chave
Em produção, com `PAINEL_NO_AR = false`, toda rota `/painel` MUST responder 404. Com o painel no ar, o middleware renova a sessão do Supabase e redireciona para `/painel/entrar` quem não tem sessão (exceto a própria tela de entrada); sem `SUPABASE_ANON_KEY` o middleware deixa passar e a tela de entrada avisa que o acesso não está ativo.

#### Scenario: Visitante sem sessão abre o painel
- **WHEN** alguém sem sessão abre `/painel/<slug>`
- **THEN** é redirecionado para `/painel/entrar`

### Requirement: Login, saída e troca de senha
O login SHALL validar e-mail e senha e responder "E-mail ou senha incorretos." para qualquer falha. Login com `must_change_password` MUST ser levado a `/painel/trocar-senha`, onde a nova senha precisa ter 8+ caracteres, confirmação igual e ser diferente da provisória. Um login ligado a uma barbearia entra direto nela; a mais de uma, escolhe; a nenhuma, vê aviso para pedir acesso ao dono.

#### Scenario: Primeiro acesso com senha provisória
- **WHEN** um usuário criado pelo dono entra pela primeira vez
- **THEN** é levado a trocar a senha antes de ver o painel

### Requirement: Porta de toda página e ação
`requirePanel` SHALL conferir o usuário no servidor de Auth (`getUser`), a barbearia ativa do slug e o vínculo ativo em `tenant_members`; quem não é da barbearia MUST receber 404 (não "sem permissão"). Toda ação passa também pela checagem de papel e a RLS confere de novo no banco. Erros do banco viram mensagens amigáveis, sem SQL na tela.

#### Scenario: Usuário de outra barbearia
- **WHEN** um login da barbearia A abre `/painel/<slug-da-B>`
- **THEN** recebe 404

### Requirement: Papéis da equipe
Os papéis são owner (Dono), manager (Gerente / recepção) e barber (Barbeiro). Dono e gerente gerenciam serviços, horários, produtos, clientes, dados da barbearia e custos; só o dono adiciona pessoas, muda papel, ativa/desativa e gera senha nova. Telefone completo só para dono e gerente; CPF completo só para o dono. O banco MUST manter ao menos um dono ativo por barbearia.

#### Scenario: Barbeiro abre Custos
- **WHEN** um barbeiro acessa `/painel/<slug>/custos`
- **THEN** é redirecionado para a agenda

#### Scenario: Remover o último dono
- **WHEN** o único dono ativo é desativado ou rebaixado
- **THEN** o banco recusa com "A barbearia precisa de ao menos um dono ativo."

### Requirement: Adicionar pessoa à equipe
Ao adicionar alguém, o dono SHALL informar nome, e-mail e papel; barbeiro MUST estar ligado a um profissional da agenda. Se o e-mail já tem perfil, a pessoa só ganha acesso a esta barbearia com a mesma senha; senão é criado login com senha provisória de 14 caracteres (sem caracteres ambíguos), mostrada uma vez ao dono e trocada no primeiro acesso.

#### Scenario: Pessoa que já trabalha em outra barbearia
- **WHEN** o e-mail informado já tem login no MJCLUB
- **THEN** a pessoa passa a acessar esta barbearia sem senha nova

### Requirement: Senha nova só para quem é só desta barbearia
O dono MUST NOT gerar senha nova para si mesmo nem para quem também está em outra barbearia ou é usuário de parceiro; se a contagem não puder ser conferida, recusa.

#### Scenario: Funcionário com acesso em outro lugar
- **WHEN** o dono pede senha nova para alguém que também é de outra barbearia
- **THEN** recebe "Esta pessoa também tem acesso em outro lugar do MJCLUB. Ela mesma precisa trocar a senha."
