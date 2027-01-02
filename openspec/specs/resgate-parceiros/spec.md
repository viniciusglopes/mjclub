# resgate-parceiros Specification

## Purpose
Resgate de benefícios em parceiros: o membro gera um código em `/minha-conta` e o
parceiro valida no balcão em `/parceiro`. Documentado em 01/01/2027 a partir de
`src/app/(legado)/minha-conta/actions.ts`, `src/app/(legado)/parceiro/actions.ts`
e `src/lib/db/{demo,supabase}.ts`.

## Requirements

### Requirement: Geração do código de resgate
O sistema SHALL gerar o código usando a assinatura ativa do membro LOGADO (buscada no
servidor, nunca de campo do formulário). O código tem 6 caracteres do alfabeto sem
ambiguidade, nasce `pending` e vale 24 horas. O sistema MUST recusar oferta
inexistente, oferta desativada e resgate acima de `max_redemptions_per_member`
(contando os que não estão `expired` nem `canceled`).

#### Scenario: Sem plano ativo
- **WHEN** a sessão não tem perfil com assinatura ativa
- **THEN** a pessoa volta a `/minha-conta` com "Você não tem um plano ativo."

#### Scenario: Limite atingido
- **WHEN** o membro já usou a oferta o número máximo de vezes
- **THEN** nenhum código é gerado e a mensagem de limite é exibida

### Requirement: Validação pelo parceiro
A validação SHALL normalizar o código (trim, maiúsculas) e MUST aceitar apenas código
da barbearia, de oferta do próprio parceiro logado, ainda não validado e não
expirado. Código vencido passa a `expired`. No driver `supabase`, a atualização para
`validated` filtra por status `pending` para não validar duas vezes em corrida.

#### Scenario: Código de outro parceiro
- **WHEN** o parceiro digita um código de oferta de outro parceiro
- **THEN** recebe "Este código é de outro parceiro." e nada muda

#### Scenario: Código já usado
- **WHEN** o código já está `validated`
- **THEN** recebe "Este código já foi usado."

#### Scenario: Código válido
- **WHEN** o código é válido
- **THEN** o resgate vira `validated` com data e o parceiro vê "<oferta> liberado para <membro>"
