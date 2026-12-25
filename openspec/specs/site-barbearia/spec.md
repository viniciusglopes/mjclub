# site-barbearia

> Criado em 24/12/2026 a partir do código da branch claude/mjclub-saas-poc-vo6dg9 (último commit 10b2916).

## Purpose

Site público de cada barbearia em `/<slug>`: resolução do tenant pelo endereço, slugs reservados, tema com a cor da barbearia, vitrine de serviços, planos e parceiros. Código em `src/app/[slug]/`, `src/lib/tenant.ts`, `src/lib/slugs.ts` e `src/lib/db/platform.ts`.

## Requirements

### Requirement: Barbearia resolvida pelo slug a cada requisição
O sistema SHALL resolver a barbearia de `/<slug>` a cada requisição (sem guardar tenant no processo), normalizando o slug (decodifica, tira espaços, minúsculas) e respondendo 404 quando não houver barbearia ATIVA com ele.

#### Scenario: Slug de barbearia inativa
- **WHEN** o visitante abre `/<slug>` de uma barbearia com `active = false`
- **THEN** recebe a página 404

#### Scenario: URL malformada
- **WHEN** o slug não pode ser decodificado (ex.: sequência percentual inválida)
- **THEN** o sistema trata como barbearia inexistente, sem erro 500

### Requirement: Slugs reservados e formato
Um slug MUST ter de 3 a 40 caracteres, só minúsculas, dígitos e hífen no meio, sem `--`, e MUST NOT estar na lista `RESERVED_SLUGS` (rotas do produto como `admin`, `painel`, `entrar`, `api`, `clube`, `agendar`, e arquivos técnicos como `_next`, `favicon.ico`, `health`). Slug inválido ou reservado nem chega ao banco.

#### Scenario: Linha gravada com slug reservado
- **WHEN** existe no banco uma barbearia com slug `admin`
- **THEN** `/admin` nunca resolve para ela

### Requirement: Tema pela cor da barbearia
O site SHALL usar a cor `brand_primary` da barbearia apenas se for hexadecimal `#rrggbb` (senão a cor padrão), e derivar variações de texto com contraste mínimo para fundo claro e escuro.

#### Scenario: Cor inválida no banco
- **WHEN** `brand_primary` não é um hexadecimal de 6 dígitos
- **THEN** o site usa a cor padrão, sem injetar o valor no CSS

### Requirement: Vitrine da barbearia
A página `/<slug>` SHALL mostrar nome, botões "Agendar horário" (`/<slug>/agendar`) e clube (`/<slug>/clube`), link de WhatsApp quando cadastrado, lista de serviços com link direto para agendar aquele serviço, planos com link para assinar e link para `/<slug>/clube/parceiros`.

#### Scenario: Cliente escolhe um serviço na vitrine
- **WHEN** clica em um serviço da lista
- **THEN** vai para `/<slug>/agendar?servico=<id>` com o serviço já escolhido
