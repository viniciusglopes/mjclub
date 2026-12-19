# Endereços das barbearias

## Purpose

Definir como o MJClub descobre qual barbearia (tenant) atende cada endereço e como os
endereços do próprio produto ficam protegidos. Documentado em 19/12/2026 a partir do código
(commit c04604a).

## Requirements

### Requirement: Barbearia resolvida pelo slug da URL

O sistema SHALL resolver a barbearia de `/<slug>` no servidor a cada requisição, normalizando o
slug para minúsculas, e MUST responder 404 quando o slug for inválido, reservado, inexistente ou
de barbearia inativa.

#### Scenario: Barbearia ativa

- **WHEN** alguém abre `/<slug>` de uma barbearia ativa
- **THEN** o site dessa barbearia é exibido

#### Scenario: Barbearia inativa ou inexistente

- **WHEN** alguém abre um slug inexistente ou de barbearia com `active = false`
- **THEN** a resposta é a página 404 "Essa cadeira está vazia"

#### Scenario: Slug reservado gravado no banco

- **WHEN** existe uma linha em `tenants` com um slug reservado, como `admin`
- **THEN** o slug é recusado antes de consultar o banco e nenhuma barbearia abre nesse endereço

### Requirement: Formato do slug e palavras reservadas

Um slug válido MUST ter de 3 a 40 caracteres, só minúsculas, dígitos e hífen no meio, sem dois
hífens seguidos, e MUST NOT estar na lista de reservados (`src/lib/slugs.ts`), que inclui as
rotas do produto e pastas técnicas. `site` é reservado desde 18/12/2026 (commit 8c7e2e5), por
ser a pasta das imagens públicas.

#### Scenario: Slug igual a rota do produto

- **WHEN** o slug avaliado é `painel`, `entrar` ou `site`
- **THEN** ele é considerado inválido

### Requirement: Tenant nunca vem do formulário

As ações públicas de agendar e assinar SHALL resolver a barbearia de novo a partir do slug e
MUST NOT aceitar identificador de tenant enviado pelo navegador.

#### Scenario: Slug inválido no envio

- **WHEN** um formulário de agendamento ou assinatura chega com slug que não resolve
- **THEN** nada é gravado e a pessoa é levada para `/`

### Requirement: Endereços antigos da MJ redirecionados

O sistema SHALL redirecionar de forma permanente `/agendar`, `/agendar/confirmado/:id`, `/clube`
e `/clube/parceiros` para os mesmos caminhos sob `/mjbarbearia`, preservando a query string.

#### Scenario: Link antigo de agendamento

- **WHEN** alguém abre `/agendar?servico=X`
- **THEN** é redirecionado para `/mjbarbearia/agendar?servico=X`

### Requirement: Áreas presas à MJ Barbearia

As rotas `/entrar`, `/minha-conta`, `/admin` e `/parceiro` SHALL usar um tenant fixo, definido por
`MJCLUB_TENANT_ID` ou, na falta dela, pela MJ Barbearia do seed. Essas páginas SHALL ser montadas
a cada visita, sem consultar o banco durante o build (commit 507adbb).

#### Scenario: Build com banco parado

- **WHEN** a imagem é gerada com o banco fora do ar
- **THEN** o build não falha por causa dessas páginas
