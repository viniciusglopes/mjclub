# site-barbearia

> Criada em 31/12/2026 a partir do código da branch claude/mjclub-saas-poc-vo6dg9 (HEAD 10b2916).
> Código: `src/app/[slug]/layout.tsx`, `src/app/[slug]/page.tsx`, `src/lib/tenant.ts`,
> `src/lib/slugs.ts`, `src/lib/db/platform.ts`, `next.config.ts`.

## Purpose

Site público de cada barbearia em `mjclub.com.br/<slug>`: resolve o tenant pelo endereço,
aplica a cor da marca e oferece agendamento, clube, serviços e contato por WhatsApp.

## Requirements

### Requirement: Resolução do tenant pelo slug
O sistema SHALL resolver a barbearia a cada requisição a partir do slug da URL, normalizado
(decodificado, sem espaços, minúsculo). Slug malformado, fora do padrão (3 a 40 caracteres,
minúsculas, dígitos e hífen no meio, sem `--`), reservado (ex.: `admin`, `painel`, `entrar`,
`api`, `_next`), inexistente ou de barbearia inativa MUST resultar em 404 sem consultar o banco
nos casos de formato inválido ou reservado. O tenant nunca é lido de campo de formulário.

#### Scenario: Slug reservado
- **WHEN** alguém acessa um endereço cujo primeiro segmento é um slug reservado que não é rota existente
- **THEN** não há consulta de barbearia e a resposta é 404

#### Scenario: Barbearia inativa
- **WHEN** o slug existe mas a barbearia está com `active = false`
- **THEN** o site responde 404

### Requirement: Cor da marca segura e legível
O site SHALL aplicar a cor primária da barbearia como variáveis CSS somente quando ela for um
hexadecimal `#rrggbb`; caso contrário MUST usar a cor padrão `#c8a24a`. As variantes de texto
sobre fundo claro e escuro SHALL ser ajustadas até atingir contraste mínimo de 4,8.

#### Scenario: Cor inválida no banco
- **WHEN** `brand_primary` não é um hexadecimal de 6 dígitos
- **THEN** o site usa a cor padrão e nenhum CSS arbitrário é injetado

### Requirement: Página inicial da barbearia
A página `/<slug>` SHALL mostrar os botões "Agendar horário" e clube, a lista de serviços com link
direto para o agendamento do serviço, os planos do clube com o plano em destaque como referência
de preço "de/por", as fotos ativas da barbearia e o link de WhatsApp quando cadastrado.

#### Scenario: Escolher serviço na vitrine
- **WHEN** o cliente clica em um serviço da lista
- **THEN** é levado a `/<slug>/agendar?servico=<id>` com o serviço já escolhido

### Requirement: Endereços antigos da MJ Barbearia
Os endereços da época em que a MJ Barbearia morava na raiz (`/agendar`, `/agendar/confirmado/:id`,
`/clube`, `/clube/parceiros`) SHALL redirecionar com 308 para os equivalentes em `/mjbarbearia/...`,
preservando a query string.

#### Scenario: Link antigo de agendamento
- **WHEN** alguém abre `/agendar?servico=X`
- **THEN** recebe 308 para `/mjbarbearia/agendar?servico=X`
