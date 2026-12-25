# painel-operacao

> Criado em 24/12/2026 a partir do código da branch claude/mjclub-saas-poc-vo6dg9 (último commit 10b2916).

## Purpose

Operação diária da barbearia no painel `/painel/<slug>`: agenda do dia, serviços, horários, produtos, vendas, clientes com plano de balcão e dados/fotos da barbearia. Código em `src/app/painel/actions.ts`, `src/app/painel/[slug]/` e `src/lib/painel/repo.ts`; regras de banco nas migrations `20261030*`.

## Requirements

### Requirement: Agenda do dia
A agenda SHALL mostrar os atendimentos do dia escolhido (padrão hoje em Brasília); barbeiro vê só os próprios e não filtra por profissional. Qualquer papel muda o status (pendente, confirmado, cancelado, não veio), mas "atendido" MUST passar pela escolha da forma de pagamento.

#### Scenario: Marcar como atendido sem forma
- **WHEN** alguém tenta mudar o status direto para concluído
- **THEN** recebe "Escolha a forma de pagamento para marcar como atendido."

### Requirement: Concluir atendimento com forma de pagamento
`complete_appointment` SHALL aceitar dinheiro, pix, débito, crédito ou plano; gravar em `appointment_costs` o valor cobrado (zero quando "plano"), a taxa da forma e a comissão do profissional; e marcar o atendimento como concluído. MUST recusar atendimento cancelado ou "não veio", barbeiro em atendimento de outro profissional e barbeiro corrigindo a forma de um atendimento já concluído (dono ou gerente podem corrigir).

#### Scenario: Atendimento pago pelo plano
- **WHEN** o atendimento é concluído com forma "plano"
- **THEN** o valor cobrado, a taxa e a comissão ficam zero, porque o dinheiro entrou pela mensalidade

### Requirement: Agendamento pelo painel
Qualquer papel SHALL criar atendimento com nome, telefone com DDD, data, horário, profissional e serviço ativos; barbeiro agenda só para si, venha o que vier do formulário; o profissional precisa fazer o serviço; horário ocupado é recusado com "Esse horário já está ocupado."

#### Scenario: Barbeiro escolhe outro profissional
- **WHEN** um barbeiro envia o formulário com outro profissional
- **THEN** o atendimento é criado no nome do próprio barbeiro

### Requirement: Cadastros de serviços, equipe da agenda, horários e produtos
Dono e gerente SHALL cadastrar serviços (duração de 1 a 600 minutos, preço e preço de membro opcional em reais), profissionais da agenda com serviços que fazem, grade semanal (por dia, início e fim HH:MM com fim depois do início, salva pela função `save_work_schedule`) e produtos (preço e estoque inteiro ou vazio para não controlar). Desativar substitui apagar.

#### Scenario: Grade com fim antes do início
- **WHEN** um dia tem fim menor ou igual ao início
- **THEN** o dia mostra "O fim precisa ser depois do início." e nada é salvo

### Requirement: Vendas de produtos
Qualquer papel SHALL registrar venda com pelo menos um item, forma (dinheiro, pix, débito ou crédito) e `request_id` único (evita duplicar no reenvio), pela função `register_sale`, que baixa estoque e recusa produto de outra barbearia ou estoque insuficiente. Barbeiro vende só em nome próprio e precisa estar ligado a um profissional. Cancelar venda é só para dono e gerente.

#### Scenario: Estoque insuficiente
- **WHEN** a quantidade pedida passa do estoque controlado
- **THEN** a venda é recusada com "Estoque insuficiente de <produto>."

### Requirement: Clientes e plano de balcão
Dono e gerente SHALL cadastrar cliente com nome e telefone ou CPF (CPF validado), únicos por barbearia, e lançar plano de balcão com carteirinha gerada e validade opcional; só uma assinatura ativa por cliente. Gerente vê o CPF mascarado e, se não mexer no campo, o CPF gravado é mantido.

#### Scenario: Telefone repetido
- **WHEN** já existe cliente com o mesmo telefone na barbearia
- **THEN** o campo mostra "Já há cliente com este telefone."

### Requirement: Dados e fotos da barbearia
Dono e gerente SHALL editar nome, frase, WhatsApp, endereço e cor; a cor MUST ter contraste mínimo de 4,5 com o fundo escuro. Fotos: até 12 ativas, até 3 MB, conteúdo conferido pelos bytes (JPG, PNG ou WebP), enviadas ao bucket `tenant-photos` na pasta da barbearia; remover só desativa.

#### Scenario: Arquivo que não é imagem
- **WHEN** o arquivo enviado não tem assinatura de JPG, PNG ou WebP
- **THEN** recebe "Use JPG, PNG ou WebP." e nada é enviado
