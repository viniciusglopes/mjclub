# cadastro-interesse Specification

## Purpose
Página do produto MJCLUB (`/`) e o formulário "Cadastrar minha barbearia", que só
registra o interesse (lead). Documentado em 01/01/2027 a partir de
`src/app/(produto)/actions.ts` e `src/lib/planos-app.ts`.

## Requirements

### Requirement: Registro de interesse validado
O formulário SHALL exigir nome da barbearia, responsável e cidade (2 a 80
caracteres), WhatsApp com DDD (10 ou 11 dígitos, aceitando o 55 na frente) e número de
usuários inteiro de 1 a 200. Em erro, os valores digitados MUST voltar ao formulário.

#### Scenario: Mais de 200 usuários
- **WHEN** o número de usuários é maior que 200
- **THEN** a tela pede para falar pelo WhatsApp e nada é gravado

### Requirement: Proteção contra robôs e repetição
O sistema SHALL responder sucesso sem gravar quando o campo invisível `site` vier
preenchido; MUST limitar a 3 envios por hora por IP (IP guardado só como hash com
segredo do servidor) e, para o mesmo WhatsApp em 24 horas, responder sucesso sem
gravar duplicado.

#### Scenario: Honeypot preenchido
- **WHEN** o campo `site` vem preenchido
- **THEN** a resposta é de sucesso e nenhum lead é gravado

#### Scenario: Quarto envio na hora
- **WHEN** o mesmo IP envia pela quarta vez em uma hora
- **THEN** a tela pede para tentar mais tarde

### Requirement: Planos e preço do produto
A página SHALL exibir a seção de planos para o cliente final só quando `PLANOS_APP`
tiver itens (hoje vazia), e o preço para a barbearia por pessoa da equipe com login
vem de `PRECO_POR_USUARIO`.

#### Scenario: Lista de planos vazia
- **WHEN** `PLANOS_APP` está vazia
- **THEN** a seção de planos para o cliente final não aparece
