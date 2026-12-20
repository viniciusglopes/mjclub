# Página do produto

## Purpose

Apresentar o MJClub a clientes, empresas parceiras e barbearias e captar o interesse de novas barbearias. Documentado em 20/12/2026 a partir do código do commit f16f708.

## Requirements

### Requirement: Página resistente a falha do banco
A página `/` SHALL abrir mesmo com o banco indisponível, esperando a vitrine de barbearias por no máximo 2,5 segundos.

#### Scenario: Banco fora do ar
- **WHEN** a consulta falha ou passa do tempo
- **THEN** a página abre sem os dados das barbearias

### Requirement: Preço para a barbearia
A página SHALL informar R$ 29,90 por mês por pessoa da equipe com login e oferecer um simulador por donos, barbeiros e recepção. Planos do app para o cliente final só aparecem quando a lista `PLANOS_APP` tem itens, e hoje ela está vazia.

#### Scenario: Simular a equipe
- **WHEN** a pessoa muda a quantidade de usuários
- **THEN** o valor mensal é recalculado na hora

### Requirement: Cadastro de interesse
O formulário SHALL registrar nome da barbearia, responsável, WhatsApp, cidade e quantidade de usuários (1 a 200) em `leads_barbearias`. A tabela MUST ficar inacessível a visitantes e usuários conectados, e o IP é guardado só como hash.

#### Scenario: Muitos envios do mesmo acesso
- **WHEN** o mesmo IP já fez 3 cadastros na última hora
- **THEN** o novo envio é recusado com pedido para tentar mais tarde

#### Scenario: WhatsApp repetido no dia
- **WHEN** o mesmo WhatsApp já foi cadastrado nas últimas 24 horas
- **THEN** a pessoa vê a confirmação e nada é gravado de novo

#### Scenario: Robô preenche o campo oculto
- **WHEN** o campo invisível vem preenchido
- **THEN** a resposta é de sucesso e nada é gravado

### Requirement: Proposta de parceiro
A empresa interessada SHALL montar o benefício com prévia do cupom e enviar pelo WhatsApp. Nada MUST ser gravado no sistema nesse envio.

#### Scenario: Número de parceiros não configurado
- **WHEN** `MJCLUB_WHATSAPP_PARCEIROS` não está definida com um número completo
- **THEN** o WhatsApp abre com a mensagem pronta para a pessoa escolher o contato
