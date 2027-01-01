# clube-beneficios Specification

## Purpose
Clube de benefícios de cada barbearia (`/<slug>/clube` e `/<slug>/clube/parceiros`):
vitrine de planos e parceiros e assinatura online. Documentado em 01/01/2027 a
partir de `src/app/[slug]/clube`, `src/lib/codes.ts` e `src/lib/db`.

## Requirements

### Requirement: Vitrine pública do clube
O sistema SHALL exibir publicamente os planos ativos da barbearia e a vitrine de
parceiros e ofertas, sem exigir login.

#### Scenario: Visitante abre o clube
- **WHEN** um visitante abre `/<slug>/clube`
- **THEN** vê os planos ativos daquela barbearia

### Requirement: Assinatura sem cobrança
A assinatura (`subscribeToPlan`) SHALL validar nome (mín. 2 caracteres) e celular
(10 ou 11 dígitos), MUST aceitar só plano ativo da própria barbearia e cria o perfil
quando o celular ainda não é conhecido. Não há gateway de pagamento: a assinatura
nasce ativa. Cada perfil MUST ter no máximo uma assinatura ativa (garantido no banco).

#### Scenario: Plano de outra barbearia
- **WHEN** o formulário envia o id de um plano de outro tenant ou inativo
- **THEN** a pessoa volta ao clube com "Plano indisponível." e nada é gravado

#### Scenario: Assinatura na barbearia legado
- **WHEN** a assinatura é feita na barbearia de `MJCLUB_TENANT_ID`
- **THEN** é criada a sessão de membro e a pessoa vai para `/minha-conta?bemvindo=1`

#### Scenario: Assinatura em outra barbearia
- **WHEN** a assinatura é feita em barbearia que não é a legado
- **THEN** a pessoa volta para `/<slug>/clube?assinado=1`, sem sessão

### Requirement: Carteirinha com código legível
Cada assinatura SHALL ter um `member_code` no formato `<SIGLA>-XXXX-XXX`, com alfabeto
sem caracteres ambíguos (sem 0, O, 1, I, L). A sigla vem do nome da barbearia; códigos
já emitidos não mudam quando o nome muda.

#### Scenario: Código gerado
- **WHEN** uma assinatura é criada para "MJ Barbearia"
- **THEN** o código tem o formato `MJ-XXXX-XXX`
