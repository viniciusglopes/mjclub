# site-barbearia Specification

## Purpose
Site público de cada barbearia em `mjclub.com.br/<slug>`: resolução do tenant pelo
endereço, proteção das rotas do próprio MJCLUB contra slugs de barbearia e tema de
cores por barbearia. Documentado em 01/01/2027 a partir do código da branch
`claude/mjclub-saas-poc-vo6dg9` (`src/lib/slugs.ts`, `src/lib/tenant.ts`,
`src/lib/db/platform.ts`, `src/app/[slug]`).

## Requirements

### Requirement: Barbearia resolvida pelo slug a cada requisição
O sistema SHALL resolver a barbearia de `/[slug]` a cada requisição, normalizando o
slug (decodificação de URL, `trim`, minúsculas) e retornando 404 quando não houver
barbearia ATIVA com aquele slug. Nenhum tenant MUST ficar guardado no processo entre
requisições.

#### Scenario: Slug de barbearia ativa
- **WHEN** o visitante abre `/mjbarbearia` e existe tenant ativo com esse slug
- **THEN** o site da barbearia é exibido com os dados daquele tenant

#### Scenario: Barbearia inativa ou inexistente
- **WHEN** o slug não existe ou o tenant está com `active = false`
- **THEN** a resposta é 404

#### Scenario: URL malformada
- **WHEN** o slug contém sequência percent-encoded inválida
- **THEN** o tenant é tratado como inexistente (404), sem erro 500

### Requirement: Slugs reservados e formato de slug
O sistema MUST recusar como barbearia qualquer slug fora do padrão (3 a 40
caracteres, só minúsculas, dígitos e hífen no meio, sem `--`) ou presente na lista
`RESERVED_SLUGS` (rotas do produto como `admin`, `painel`, `api`, `entrar`, `clube`,
arquivos técnicos como `_next`, `favicon.ico`, `robots.txt`). Esses slugs não chegam
a ser consultados no banco.

#### Scenario: Slug reservado gravado no banco
- **WHEN** existe uma linha de tenant com slug `admin`
- **THEN** `findTenantBySlug` retorna nulo e a rota nunca é tratada como barbearia

### Requirement: Cor da barbearia aplicada com segurança e legibilidade
O sistema SHALL pintar o site com a cor `brand_primary` do tenant somente quando ela
for hexadecimal `#rrggbb`; caso contrário MUST usar a cor padrão. O tema público
SHALL derivar variantes escura e clara da cor para manter contraste de texto de pelo
menos 4,5:1 sobre o creme e sobre o preto.

#### Scenario: Cor inválida no banco
- **WHEN** `brand_primary` contém algo que não é `#rrggbb`
- **THEN** o site usa a cor padrão e nenhum valor do banco é injetado no CSS

### Requirement: Sigla e nome do clube por barbearia
O sistema SHALL exibir a sigla da barbearia (derivada do nome, ignorando palavras
genéricas como "Barbearia", "Studio", "de") e o nome do clube como
`Clube <nome da barbearia>`.

#### Scenario: Sigla de nome com palavra genérica
- **WHEN** o tenant se chama "MJ Barbearia"
- **THEN** a sigla exibida é `MJ`
