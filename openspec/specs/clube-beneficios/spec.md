# clube-beneficios

> Criada em 31/12/2026 a partir do código da branch claude/mjclub-saas-poc-vo6dg9 (HEAD 10b2916).
> Código: `src/app/[slug]/clube/*`, `src/app/(legado)/minha-conta/actions.ts`,
> `src/app/(legado)/parceiro/*`, `src/lib/codes.ts`, `src/lib/db/supabase.ts`.

## Purpose

Clube de assinatura de cada barbearia: vitrine de planos e parceiros, assinatura sem cobrança,
carteirinha digital e ciclo de resgate de benefícios (membro gera código, parceiro valida).

## Requirements

### Requirement: Assinatura de plano sem cobrança
A assinatura em `/<slug>/clube` SHALL validar nome e celular, aceitar só plano ativo da própria
barbearia e criar a assinatura já ativa, sem gateway de pagamento. Na MJ (tenant legado) o
assinante MUST receber sessão de membro e ir para `/minha-conta?bemvindo=1`; nas demais
barbearias a confirmação SHALL ficar na própria página do clube (`?assinado=1`).

#### Scenario: Plano de outra barbearia
- **WHEN** o formulário traz o id de um plano de outra barbearia ou inativo
- **THEN** a assinatura não é criada e a página mostra "Plano indisponível."

#### Scenario: Assinatura na MJ
- **WHEN** um cliente assina um plano da MJ Barbearia
- **THEN** a assinatura nasce ativa e ele entra em "Minha conta" com a mensagem de boas-vindas

### Requirement: Carteirinha do membro
O código da carteirinha SHALL ter o formato `<SIGLA>-XXXX-XXX`, com sigla derivada do nome da
barbearia (ignorando palavras genéricas como "Barbearia") e caracteres de um alfabeto sem
0/O/1/I/L.

#### Scenario: Sigla da barbearia
- **WHEN** a barbearia se chama "MJ Barbearia"
- **THEN** as carteirinhas começam com `MJ-`

### Requirement: Geração de código de resgate
O membro logado SHALL gerar um código de 6 caracteres para um benefício usando a assinatura ativa
buscada pelo servidor (nunca um id vindo do formulário). O código MUST valer 24 horas. O sistema
MUST recusar oferta inexistente ou desativada e recusar quando o membro já tem resgates pendentes
ou validados em quantidade igual a `max_redemptions_per_member`; se não conseguir contar, recusa.

#### Scenario: Limite atingido
- **WHEN** o membro já usou o benefício o número máximo de vezes
- **THEN** nenhum código é gerado e "Minha conta" mostra "Você já usou este benefício o número máximo de vezes."

#### Scenario: Sem plano ativo
- **WHEN** quem pede o resgate não tem assinatura online ativa
- **THEN** a tela mostra "Você não tem um plano ativo."

### Requirement: Validação do código no balcão do parceiro
O parceiro com sessão de parceiro SHALL validar o código em `/parceiro`. O código MUST ser aceito
uma única vez, só pelo parceiro dono da oferta e dentro da validade; código vencido MUST ser
marcado como `expired`. A validação SHALL ser atômica (só atualiza se ainda `pending`).

#### Scenario: Código de outro parceiro
- **WHEN** o parceiro digita um código de oferta de outro parceiro
- **THEN** a resposta é "Este código é de outro parceiro." e nada muda

#### Scenario: Código reutilizado
- **WHEN** o código já foi validado
- **THEN** a resposta é "Este código já foi usado."

#### Scenario: Código válido
- **WHEN** o código é do parceiro, está pendente e dentro de 24 horas
- **THEN** o resgate vira `validated` e a tela mostra o benefício liberado com o nome do membro
