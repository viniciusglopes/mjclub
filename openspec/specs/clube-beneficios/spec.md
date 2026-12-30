# clube-beneficios

> Documentado em 28/12/2026 a partir do commit 10b2916.
> Código: `src/app/[slug]/clube/`, `src/app/(legado)/minha-conta/`, `src/app/(legado)/parceiro/`, `src/lib/db/supabase.ts`, `src/lib/codes.ts`.

## Purpose

Clube de benefícios de cada barbearia: assinatura de planos (sem cobrança na POC), carteirinha na área do cliente, resgate de benefícios de parceiros e validação do código no balcão do parceiro.

## Requirements

### Requirement: Assinatura de plano sem cobrança

Em `/<slug>/clube` o sistema SHALL validar nome e celular, aceitar só plano ativo da própria barbearia e criar a assinatura já ativa, sem gateway de pagamento. Na barbearia legada o assinante recebe sessão de membro e vai para `/minha-conta?bemvindo=1`; nas demais a confirmação aparece na própria página (`?assinado=1`).

#### Scenario: Plano de outra barbearia
- **WHEN** o formulário traz um `planId` que não é da barbearia do endereço ou está inativo
- **THEN** a assinatura é recusada com "Plano indisponível."

#### Scenario: Assinatura fora da barbearia legada
- **WHEN** alguém assina em uma barbearia que não é a legada
- **THEN** a assinatura é criada e a página mostra "Assinatura ativa!" sem abrir área logada

### Requirement: Área do cliente

`/minha-conta` SHALL exigir sessão de cliente ou membro e mostrar dados da barbearia legada: carteirinha (assinatura online ou, na falta, plano de balcão), próximos agendamentos e histórico pelo celular, parceiros, ofertas e resgates da assinatura online.

#### Scenario: Sem sessão
- **WHEN** alguém abre `/minha-conta` sem sessão de cliente
- **THEN** é redirecionado para `/entrar`

### Requirement: Resgate de benefício

O resgate SHALL usar a assinatura ativa do cliente logado, buscada no servidor (nunca um id vindo do formulário), exigir oferta ativa e respeitar `max_redemptions_per_member`. O código gerado tem 6 caracteres sem ambiguidade e vale 24 horas. Só assinatura online resgata; plano de balcão não.

#### Scenario: Limite de usos atingido
- **WHEN** o membro já usou a oferta o número máximo de vezes
- **THEN** o resgate é recusado com "Você já usou este benefício o número máximo de vezes."

### Requirement: Validação no balcão do parceiro

Em `/parceiro`, o parceiro logado SHALL digitar o código e o sistema MUST confirmar o benefício só se o código existir, for de uma oferta desse parceiro, não tiver sido usado e não estiver expirado; o uso é marcado de forma que dois pedidos simultâneos não validem o mesmo código.

#### Scenario: Código de outro parceiro
- **WHEN** o parceiro digita um código gerado para oferta de outro parceiro
- **THEN** recebe "Este código é de outro parceiro." e nada muda

#### Scenario: Código expirado
- **WHEN** o código foi gerado há mais de 24 horas
- **THEN** recebe "Este código expirou."
