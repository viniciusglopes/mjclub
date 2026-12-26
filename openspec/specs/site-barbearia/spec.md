# site-barbearia

## Purpose

Site público de cada barbearia em `mjclub.com.br/<slug>`, com o tenant resolvido pelo slug a cada
requisição e as cores da marca aplicadas com contraste legível. Documentado em 26/12/2026 a partir
do commit 10b2916 (`src/app/[slug]/`, `src/lib/tenant.ts`, `src/lib/slugs.ts`, `src/lib/db/platform.ts`).

## Requirements

### Requirement: Resolução do tenant pelo slug

O sistema MUST resolver a barbearia a partir do slug da URL em toda requisição, normalizando para
minúsculas e decodificando a URL. Slug com formato inválido (fora de 3 a 40 caracteres de
minúsculas, dígitos e hífen, com `--`, ou começando/terminando em hífen), slug reservado
(`RESERVED_SLUGS`, ex.: `admin`, `painel`, `entrar`, `api`), inexistente ou de barbearia inativa
MUST responder 404. Nenhum tenant SHALL ficar guardado no processo entre requisições.

#### Scenario: Slug reservado

- **WHEN** alguém acessa `/painel` ou `/admin` como se fosse uma barbearia
- **THEN** essas palavras nunca são tratadas como slug de barbearia

#### Scenario: Barbearia inativa

- **WHEN** o slug existe mas a barbearia está com `active` falso
- **THEN** o site responde 404

#### Scenario: URL malformada

- **WHEN** o slug não pode ser decodificado (ex.: sequência `%` inválida)
- **THEN** a resolução devolve "não encontrada" sem erro

### Requirement: Tema pela cor da barbearia

O site MUST usar a cor primária da barbearia apenas se for hexadecimal `#rrggbb` (senão a cor
padrão) e MUST derivar variantes de texto escura e clara com contraste de pelo menos 4,5 sobre o
creme e sobre o preto.

#### Scenario: Cor inválida no banco

- **WHEN** `brand_primary` não é um hexadecimal de 6 dígitos
- **THEN** o site usa a cor padrão e nenhum CSS vindo do banco é injetado

### Requirement: Metadados por barbearia

O título das páginas do site da barbearia MUST levar o nome dela (`<nome> · agende online`), sem o
sufixo do MJClub, com canonical em `/<slug>`.

#### Scenario: Compartilhar o link

- **WHEN** o link `/<slug>` é aberto ou compartilhado
- **THEN** título, descrição e Open Graph usam o nome e a tagline da barbearia
