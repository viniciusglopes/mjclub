# Site do produto

## Purpose

Apresentar o MJClub na raiz do domínio para clientes finais, empresas parceiras e barbearias.
Documentado em 19/12/2026 a partir dos commits 8c7e2e5, 0df0379 e aab7c09 (ES-0328 e ES-0331).

## Requirements

### Requirement: Página única com seções

A raiz `/` SHALL apresentar abertura, como funciona, o app por dentro, seja parceiro, para
barbearias, planos, dúvidas e cadastro, com menu que leva às seções. No celular o menu SHALL abrir
como folha e fechar ao tocar em um item ou fora dela.

#### Scenario: Menu no celular

- **WHEN** a pessoa abre o menu no celular e toca em uma seção
- **THEN** a folha fecha e a página vai até a seção

### Requirement: Site abre sem o banco

A página do produto SHALL esperar no máximo 2,5 segundos pela leitura das barbearias e MUST
continuar abrindo, sem a vitrine, quando o banco falha ou demora.

#### Scenario: Banco fora do ar

- **WHEN** a leitura das barbearias falha ou passa de 2,5 segundos
- **THEN** a página abre sem o link "Ver a página da..." e sem o exemplo de planos
- **AND** o erro fica registrado no log do servidor

### Requirement: Vitrine de barbearia real

A página SHALL ler as barbearias ativas com slug válido a cada visita, oferecer link para a
primeira delas e mostrar como exemplo os planos da primeira, entre as seis iniciais, que tiver
planos ativos.

#### Scenario: Plano do exemplo

- **WHEN** a pessoa clica em um plano do exemplo
- **THEN** vai para `/<slug>/clube?plano=<id>#assinar` daquela barbearia

### Requirement: Preço por usuário e simulador

O site SHALL informar o preço de R$ 29,90 por mês por pessoa da equipe com login e calcular o
total em um simulador de donos, barbeiros e recepção. O simulador MUST manter ao menos um dono e
no máximo 50 pessoas por papel.

#### Scenario: Equipe de quatro pessoas

- **WHEN** o simulador está com 1 dono, 2 barbeiros e 1 recepção
- **THEN** o valor mostrado é R$ 119,60 por mês

### Requirement: Planos do app para o cliente final desligados

A seção "Planos para usar o app" SHALL aparecer somente quando a lista `PLANOS_APP` tiver itens.
Hoje a lista está vazia.

#### Scenario: Lista vazia

- **WHEN** a página é aberta com `PLANOS_APP` vazia
- **THEN** nenhum plano pago do app é oferecido ao cliente final

### Requirement: Funções do painel anunciadas conforme a publicação

A página SHALL mostrar a imagem do painel e os itens "Vendas no balcão" e "Clientes" somente
quando `PAINEL_NO_AR` for verdadeiro, valor atual desde o commit aab7c09.

#### Scenario: Painel publicado

- **WHEN** `PAINEL_NO_AR` é verdadeiro
- **THEN** a seção para barbearias mostra a agenda do painel com dados de exemplo

### Requirement: Proposta de benefício por empresa parceira

O formulário "Monte o seu benefício" SHALL mostrar a prévia do cupom enquanto a empresa digita,
exigir empresa, ramo, benefício e cidade, e abrir o WhatsApp com a proposta pronta. Ele MUST NOT
gravar nada no banco.

#### Scenario: Campo obrigatório vazio

- **WHEN** a empresa envia sem informar a cidade
- **THEN** o campo é destacado com o aviso e o WhatsApp não abre

#### Scenario: Número do MJClub configurado

- **WHEN** `MJCLUB_WHATSAPP_PARCEIROS` tem ao menos 12 dígitos e a proposta é válida
- **THEN** o WhatsApp abre na conversa com o MJClub

#### Scenario: Número não configurado

- **WHEN** `MJCLUB_WHATSAPP_PARCEIROS` está vazia ou incompleta
- **THEN** o WhatsApp abre com a mensagem pronta para a pessoa escolher o contato

### Requirement: Abertura em 3D com alternativa leve

A abertura SHALL entregar primeiro a versão em CSS do mascote, celular e carteirinha, e SHALL
baixar a cena three.js somente quando houver GPU e a pessoa não estiver economizando dados. A cena
SHALL receber a preferência de movimento reduzido do sistema.

#### Scenario: Aparelho sem GPU

- **WHEN** o navegador usa renderizador por software ou economia de dados
- **THEN** a versão em CSS permanece e a cena 3D não é baixada

#### Scenario: Conferência forçada

- **WHEN** a URL contém `?3d`
- **THEN** a cena 3D é carregada mesmo sem GPU

### Requirement: Telas do app navegáveis

A seção do app SHALL mostrar as telas Carteirinha, Benefícios, Código e Agenda em abas, trocáveis
por clique ou pelas setas do teclado.

#### Scenario: Seta para a próxima aba

- **WHEN** o foco está em uma aba e a pessoa usa a seta para a direita
- **THEN** a próxima tela é exibida e recebe o foco

### Requirement: Páginas de erro amigáveis

O sistema SHALL mostrar "Voltamos já", com opções de tentar de novo e ir ao início, quando uma
página falhar, e "Essa cadeira está vazia" quando o endereço não existir.

#### Scenario: Falha ao carregar

- **WHEN** uma página lança erro no servidor
- **THEN** a pessoa vê "Voltamos já", sem detalhe técnico
