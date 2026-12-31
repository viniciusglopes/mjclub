# painel-equipe

> Criada em 31/12/2026 a partir do código da branch claude/mjclub-saas-poc-vo6dg9 (HEAD 10b2916).
> Código: `src/app/painel/**`, `src/lib/painel/{session,rules,admin,repo}.ts`, `src/middleware.ts`,
> migrations `20261030120000_f2_papeis_e_rls.sql`, `20261030120100_f2_fotos_barbearia.sql`,
> `20261030120200_f2_produtos_vendas_clientes.sql`.

## Purpose

Painel da equipe de cada barbearia em `/painel/<slug>`, com login real (Supabase Auth) e papéis
Dono, Gerente / recepção e Barbeiro. As consultas usam a sessão do usuário, então a RLS do banco
é a barreira real; as ações conferem o papel antes e o banco confere de novo.

## Requirements

### Requirement: Login da equipe e sessão
A equipe SHALL entrar por e-mail e senha (em `/painel/entrar` ou no `/entrar` único), com a mesma
mensagem para e-mail inexistente e senha errada. O middleware MUST renovar a sessão e mandar para
`/painel/entrar` quem não tem sessão. Quando `PAINEL_NO_AR` é falso, `/painel` MUST responder 404
em produção. Login com `must_change_password` SHALL ser levado a `/painel/trocar-senha`, que exige
no mínimo 8 caracteres, confirmação igual e senha diferente da provisória.

#### Scenario: Primeiro acesso com senha provisória
- **WHEN** um membro criado pelo dono entra pela primeira vez
- **THEN** é levado a trocar a senha antes de abrir o painel

### Requirement: Acesso só à própria barbearia
Toda página e ação do painel SHALL conferir o usuário no servidor de Auth (`getUser`), a barbearia
ativa pelo slug e o vínculo ativo em `tenant_members`. Quem não é da barbearia MUST receber 404.
Em `/painel`, login com uma barbearia SHALL entrar direto; com várias, escolhe; sem nenhuma, vê
o aviso para pedir acesso ao dono.

#### Scenario: Slug de outra barbearia
- **WHEN** um usuário logado abre `/painel/<slug>` de uma barbearia em que não trabalha
- **THEN** a resposta é 404

### Requirement: Permissões por papel
Dono e gerente SHALL ver Agenda, Vendas, Clientes, Horários, Custos, Produtos, Serviços, Equipe e
Barbearia; o barbeiro vê só Agenda, Vendas, Clientes e Horários (sem edição de horários). Páginas
de gestão abertas por barbeiro MUST redirecionar para a agenda. Telefone completo SHALL aparecer
só para dono e gerente e CPF completo só para o dono; os demais veem máscara. Ação não permitida
MUST responder "Seu acesso não permite esta ação."

#### Scenario: Gerente vê CPF mascarado
- **WHEN** o gerente abre um cliente e salva sem mexer no CPF mascarado
- **THEN** o CPF gravado é mantido

### Requirement: Agenda do dia
A agenda SHALL listar os atendimentos do dia (Brasília); o barbeiro vê só os dele. Qualquer papel
SHALL criar atendimento validando nome, telefone, data, horário e que o profissional faz o serviço;
o barbeiro MUST agendar só para si. Marcar como atendido MUST exigir a forma de pagamento (Pix,
dinheiro, débito, crédito ou plano do clube) e congelar taxa e comissão; o barbeiro conclui só o
próprio atendimento e não troca forma já registrada; atendimento cancelado ou falta não é concluído.

#### Scenario: Concluir sem forma
- **WHEN** alguém tenta mudar o status para atendido sem escolher a forma de pagamento
- **THEN** a ação recusa com "Escolha a forma de pagamento para marcar como atendido."

### Requirement: Vendas de produtos
Qualquer papel SHALL registrar venda com ao menos um item (produto e quantidade de 1 a 999),
forma de pagamento e um `request_id` que impede venda duplicada. Preço e nome vêm do banco e a
venda baixa o estoque. O barbeiro MUST vender só em nome próprio. Cancelar venda é de dono e gerente.

#### Scenario: Reenvio do mesmo formulário
- **WHEN** a mesma venda chega duas vezes com o mesmo `request_id`
- **THEN** só uma venda existe

### Requirement: Clientes e plano do balcão
Dono e gerente SHALL cadastrar clientes com nome e telefone ou CPF válido (únicos por barbearia) e
lançar ou alterar plano do clube com validade, gerando carteirinha com a sigla da barbearia; um
cliente MUST ter no máximo uma assinatura ativa. Cliente e produto se desativam, não se apagam.

#### Scenario: Plano lançado no balcão
- **WHEN** o gerente salva um cliente escolhendo um plano
- **THEN** é criada uma assinatura com código de carteirinha e validade informada

### Requirement: Equipe, serviços, horários e dados da barbearia
Só o dono SHALL adicionar, mudar papel, desativar e trocar senha de membros; barbeiro MUST estar
ligado a um profissional da agenda. Adicionar e-mail sem login cria usuário com senha provisória
mostrada uma vez; e-mail com login existente só ganha acesso. Trocar senha de quem também está
em outra barbearia ou é usuário de parceiro MUST ser recusado. A barbearia nunca fica sem dono
ativo. Dono e gerente SHALL editar serviços, grade semanal (fim depois do início), nome, frase,
WhatsApp, endereço e cor (recusada se escura demais, contraste abaixo de 4,5 contra o fundo do
painel) e fotos (JPG, PNG ou WebP conferidos pelo conteúdo, até 3 MB, até 12 fotos). Slug e
ativação da barbearia ficam fora do painel.

#### Scenario: Cor escura demais
- **WHEN** o gerente salva uma cor com contraste insuficiente
- **THEN** a ação recusa e pede uma cor mais clara

#### Scenario: Foto com extensão falsa
- **WHEN** o arquivo enviado não tem assinatura de JPG, PNG ou WebP
- **THEN** a foto é recusada com "Use JPG, PNG ou WebP."
