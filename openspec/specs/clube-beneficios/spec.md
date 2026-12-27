# clube-beneficios

## Purpose

Clube de cada barbearia: planos, assinatura (sem cobrança na POC), rede de parceiros e o ciclo de
resgate de benefício (membro gera código, parceiro valida no balcão). Documentado em 26/12/2026 a
partir do commit 10b2916 (`src/app/[slug]/clube/`, `src/app/(legado)/minha-conta/actions.ts`,
`src/app/(legado)/parceiro/`, `src/lib/codes.ts`, `src/lib/db/demo.ts`).

## Requirements

### Requirement: Assinatura de plano

Assinar MUST validar nome e celular, aceitar só plano ativo da própria barbearia e criar a
assinatura já ativa, sem gateway de pagamento. Na barbearia legada (MJ) o sistema MUST abrir sessão
de membro e levar a `/minha-conta?bemvindo=1`; nas demais, MUST confirmar na própria página do
clube (`?assinado=1`).

#### Scenario: Plano de outra barbearia

- **WHEN** o formulário envia um `planId` que não pertence ao tenant do slug
- **THEN** volta com "Plano indisponível."

### Requirement: Carteirinha do membro

O código da carteirinha MUST ter o formato `<SIGLA>-XXXX-XXX`, com a sigla derivada do nome da
barbearia ignorando palavras genéricas (ex.: "Barbearia", "de") e um alfabeto sem 0, O, 1, I e L.

#### Scenario: Sigla da MJ

- **WHEN** a barbearia se chama "MJ Barbearia"
- **THEN** a carteirinha começa com `MJ-`

### Requirement: Geração de código de resgate

Só o membro logado com assinatura online ativa MUST poder gerar código de resgate; a assinatura
MUST ser buscada pela sessão, nunca por campo do formulário. Oferta inativa MUST NOT gerar código,
e o limite `max_redemptions_per_member` (contando resgates não expirados nem cancelados) MUST ser
respeitado. O código tem 6 caracteres e vale 24 horas.

#### Scenario: Limite atingido

- **WHEN** o membro já usou o benefício o número máximo de vezes
- **THEN** recebe "Você já usou este benefício o número máximo de vezes."

#### Scenario: Cliente sem plano online

- **WHEN** quem entrou não tem assinatura online ativa (só plano de balcão ou nenhum)
- **THEN** recebe "Você não tem um plano ativo."

### Requirement: Validação no balcão do parceiro

Na área `/parceiro`, o código MUST ser normalizado para maiúsculas e validado só uma vez, só pelo
parceiro dono da oferta e dentro da validade; código vencido MUST passar a `expired`.

#### Scenario: Código de outro parceiro

- **WHEN** o parceiro digita um código de oferta de outro parceiro
- **THEN** recebe "Este código é de outro parceiro."

#### Scenario: Reuso

- **WHEN** o código já foi validado
- **THEN** recebe "Este código já foi usado."
