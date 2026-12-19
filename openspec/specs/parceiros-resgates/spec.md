# Parceiros e resgates

## Purpose

Mostrar a rede de parceiros de cada barbearia e controlar o código que o membro usa para receber
um benefício. Documentado em 19/12/2026 a partir do código (commit c04604a).

## Requirements

### Requirement: Vitrine de parceiros

`/<slug>/clube/parceiros` SHALL listar os parceiros ativos com suas ofertas ativas, rótulo e
regras. Os parceiros fictícios da demonstração estão desativados por migration e MUST NOT aparecer.

#### Scenario: Nenhum parceiro ativo

- **WHEN** a barbearia não tem parceiro ativo
- **THEN** a página avisa que os primeiros parceiros estão chegando

### Requirement: Geração do código pelo membro

Em `/minha-conta`, o cliente com assinatura online ativa SHALL poder gerar um código de 6
caracteres para uma oferta ativa, com validade de 24 horas. A assinatura MUST ser a da sessão, nunca
a enviada pelo formulário.

#### Scenario: Código gerado

- **WHEN** o membro gera o código dentro do limite
- **THEN** o código aparece em "Seus códigos" como "Pronto para usar"

#### Scenario: Sem assinatura online

- **WHEN** um cliente sem assinatura online ativa tenta gerar um código
- **THEN** recebe "Você não tem um plano ativo."

### Requirement: Limite por membro

O sistema SHALL contar códigos pendentes e validados da mesma oferta e recusar novos quando atingir
o limite por membro. Se a contagem não puder ser conferida, MUST recusar.

#### Scenario: Limite atingido

- **WHEN** o membro já tem o máximo de códigos pendentes ou usados da oferta
- **THEN** o botão fica desativado com "Limite atingido" e o servidor recusa o pedido

### Requirement: Validação pelo parceiro

Com sessão de parceiro, `/parceiro` SHALL validar o código uma única vez e somente para ofertas do
próprio parceiro, informando o benefício e o nome do membro.

#### Scenario: Código já usado

- **WHEN** o parceiro digita um código já validado
- **THEN** recebe "Este código já foi usado."

#### Scenario: Código vencido

- **WHEN** o código passou das 24 horas
- **THEN** ele é marcado como expirado e a validação é recusada

#### Scenario: Código de outro parceiro

- **WHEN** o código é de oferta de outro parceiro
- **THEN** a validação é recusada

### Requirement: Expiração só na validação

Um código vencido SHALL passar a "expirado" somente quando alguém tenta validá-lo; até lá continua
pendente e conta no limite do membro.

#### Scenario: Código vencido não apresentado

- **WHEN** passam 24 horas sem tentativa de validação
- **THEN** o código continua como pendente na conta do membro

### Requirement: Acesso de parceiro sem entrada disponível

`/parceiro` SHALL exigir Basic Auth e sessão de parceiro. Desde o commit 06ecb2a, nenhuma tela cria
sessão de parceiro: só cookies emitidos antes dessa mudança, válidos por até 30 dias, ainda abrem o
painel.

#### Scenario: Parceiro sem cookie antigo

- **WHEN** o parceiro passa pelo Basic Auth sem sessão de parceiro
- **THEN** é levado para `/entrar`, que não oferece entrada de parceiro
