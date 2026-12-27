# painel-cadastros-vendas

## Purpose

Cadastros do painel (serviços, profissionais, produtos, clientes com plano de balcão, dados e
fotos da barbearia) e registro de vendas de produtos. Documentado em 26/12/2026 a partir do commit
10b2916 (`src/app/painel/actions.ts`, migrations `20261030120100_f2_fotos_barbearia.sql` e
`20261030120200_f2_produtos_vendas_clientes.sql`).

## Requirements

### Requirement: Mensagens de erro amigáveis

As ações do painel MUST traduzir erros conhecidos do banco em mensagens de campo (telefone ou CPF
repetido, horário ocupado, cliente já no clube, pessoa já na equipe, conta ou mensalidade já paga
no mês, estoque insuficiente) e MUST NOT mostrar SQL na tela; erro de permissão (`42501`) vira
"Seu acesso não permite esta ação." e o resto vai para o log com mensagem genérica.

#### Scenario: Cliente com telefone repetido

- **WHEN** o cadastro viola `customers_tenant_phone_key`
- **THEN** o campo telefone mostra "Já há cliente com este telefone."

### Requirement: Serviços, profissionais e produtos

Só Dono e Gerente MUST poder salvar serviços (duração de 1 a 600 minutos, preço e preço de membro
opcional em reais), profissionais (com os serviços que fazem) e produtos (preço, estoque inteiro
não negativo ou vazio para não controlar).

#### Scenario: Estoque inválido

- **WHEN** o estoque informado é negativo ou fracionado
- **THEN** o campo mostra "Número inteiro, ou vazio para não controlar."

### Requirement: Clientes e plano de balcão

Só Dono e Gerente MUST cadastrar clientes; cada cliente MUST ter telefone ou CPF (CPF com dígitos
verificadores válidos). O Gerente vê CPF mascarado e, se não mexer no campo, o CPF gravado é
mantido. Ao escolher um plano para cliente sem assinatura, o sistema MUST criar assinatura de
balcão com carteirinha `<SIGLA>-XXXX-XXX` e validade opcional até 23:59:59 do dia informado;
cada cliente MUST ter no máximo uma assinatura ativa.

#### Scenario: Gerente salva cliente sem tocar no CPF

- **WHEN** o campo CPF volta com a máscara `*`
- **THEN** o CPF já gravado é preservado

### Requirement: Registro e cancelamento de venda

Qualquer papel MUST poder registrar venda com ao menos um produto (quantidade inteira de 1 a 999) e
forma `dinheiro`, `pix`, `debito` ou `credito`. A função `register_sale` MUST ser idempotente por
`request_id`, recusar produto de outra barbearia ou estoque insuficiente, e o barbeiro MUST vender
só em nome próprio. Só Dono e Gerente MUST cancelar venda, devolvendo o estoque controlado.

#### Scenario: Reenvio do mesmo formulário

- **WHEN** a venda é enviada duas vezes com o mesmo `request_id`
- **THEN** só uma venda existe e a segunda chamada devolve a mesma

#### Scenario: Estoque insuficiente

- **WHEN** a quantidade pedida passa do estoque controlado
- **THEN** a venda é recusada com "Estoque insuficiente de <produto>."

### Requirement: Dados e fotos da barbearia

Dono e Gerente MUST poder alterar nome, tagline, WhatsApp, endereço e cor; a cor MUST ter contraste
de pelo menos 4,5 contra o fundo escuro. Fotos MUST ter até 3 MB, no máximo 12 ativas, e o tipo
MUST ser conferido pelo conteúdo (JPG, PNG ou WebP), indo para o bucket `tenant-photos` na pasta da
barbearia. Remover foto a desativa.

#### Scenario: Arquivo com extensão de imagem mas outro conteúdo

- **WHEN** o arquivo enviado não começa com a assinatura de JPG, PNG ou WebP
- **THEN** é recusado com "Use JPG, PNG ou WebP."
