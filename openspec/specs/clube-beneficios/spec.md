# clube-beneficios

> Criado em 24/12/2026 a partir do código da branch claude/mjclub-saas-poc-vo6dg9 (último commit 10b2916).

## Purpose

Clube de cada barbearia: assinatura de planos em `/<slug>/clube`, vitrine de parceiros, carteirinha com código de membro, geração de código de resgate pelo membro e validação no balcão do parceiro. Código em `src/app/[slug]/clube/`, `src/app/(legado)/minha-conta/actions.ts`, `src/app/(legado)/parceiro/`, `src/lib/codes.ts` e drivers em `src/lib/db/`.

## Requirements

### Requirement: Assinatura sem cobrança
A ação `subscribeToPlan` SHALL resolver a barbearia pelo slug, validar nome (2+ caracteres) e celular (10 ou 11 dígitos), aceitar só plano ativo da própria barbearia e criar a assinatura já ativa, sem passar por gateway de pagamento. Na barbearia legada (MJ) abre a sessão de membro e leva para `/minha-conta?bemvindo=1`; nas demais confirma em `/<slug>/clube?assinado=1`.

#### Scenario: Plano de outra barbearia
- **WHEN** o formulário envia um `planId` que não é da barbearia do slug
- **THEN** a pessoa volta com "Plano indisponível."

#### Scenario: Assinatura em barbearia que não é a MJ
- **WHEN** alguém assina um plano em `/<slug>/clube` de outra barbearia
- **THEN** a assinatura é criada e a página mostra a confirmação, sem abrir sessão

### Requirement: Códigos legíveis no balcão
A carteirinha SHALL ter o formato `<SIGLA>-XXXX-XXX` e o código de resgate 6 caracteres, ambos do alfabeto sem 0, O, 1, I e L. A sigla vem do nome da barbearia ignorando palavras genéricas (ex.: "Barbearia", "de", "do").

#### Scenario: Sigla da MJ Barbearia
- **WHEN** a carteirinha é gerada para "MJ Barbearia"
- **THEN** o código começa com `MJ-`

### Requirement: Resgate só pelo membro logado
A ação `redeemOffer` MUST usar a assinatura ativa do membro da sessão (nunca um id vindo do formulário), recusar oferta inexistente ou inativa e recusar quando o membro já atingiu `max_redemptions_per_member`. O código de resgate vale 24 horas.

#### Scenario: Cliente sem plano ativo tenta resgatar
- **WHEN** a sessão não tem assinatura ativa
- **THEN** volta para `/minha-conta` com "Você não tem um plano ativo."

### Requirement: Validação pelo parceiro
A validação de um código MUST aceitar só código existente, do próprio parceiro, ainda não usado e dentro da validade; código vencido é marcado como expirado.

#### Scenario: Código de outro parceiro
- **WHEN** o parceiro digita um código gerado para oferta de outro parceiro
- **THEN** recebe "Este código é de outro parceiro."

#### Scenario: Código expirado
- **WHEN** o código foi gerado há mais de 24 horas
- **THEN** recebe "Este código expirou." e o resgate passa a `expired`
