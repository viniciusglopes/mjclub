# site-barbearia

> Documentado em 28/12/2026 a partir do commit 10b2916.
> Código: `src/app/[slug]/`, `src/lib/tenant.ts`, `src/lib/slugs.ts`, `src/lib/db/platform.ts`, `src/lib/codes.ts`.

## Purpose

Cada barbearia (tenant) tem o próprio site público em `mjclub.com.br/<slug>`, com página inicial, agendamento e clube, pintado com a cor da marca da barbearia.

## Requirements

### Requirement: Resolução do tenant pelo slug

O sistema SHALL resolver a barbearia a cada requisição a partir do slug da URL: decodifica, apara, converte para minúsculas, exige formato válido (3 a 40 caracteres, só `a-z`, `0-9` e hífen no meio, sem `--`) e que o slug não esteja na lista `RESERVED_SLUGS`. Só barbearia com `active = true` é encontrada; caso contrário a rota responde 404. Nenhum tenant fica guardado no processo entre requisições.

#### Scenario: Slug reservado
- **WHEN** alguém abre `/painel` ou `/admin` como se fosse barbearia
- **THEN** esses nomes nunca são tratados como slug de barbearia

#### Scenario: Barbearia desativada ou URL malformada
- **WHEN** o slug não existe, está inativo ou tem codificação inválida
- **THEN** a página responde 404

### Requirement: Tema pela cor da barbearia

O site público SHALL usar a cor `brand_primary` da barbearia somente se for hexadecimal `#rrggbb`; senão usa a cor padrão dourada. A partir dela o sistema MUST derivar variações para texto sobre fundo claro e escuro com contraste de pelo menos 4,8 e a cor do texto por cima da marca.

#### Scenario: Cor inválida no banco
- **WHEN** `brand_primary` não é um hexadecimal de 6 dígitos
- **THEN** o site usa a cor padrão, sem injetar o valor no CSS

### Requirement: Sigla e código de carteirinha

A sigla da barbearia SHALL ser derivada do nome ignorando palavras genéricas (ex.: "Barbearia", "de", "do") e o código de carteirinha SHALL ter o formato `<SIGLA>-XXXX-XXX` com alfabeto sem caracteres ambíguos (sem 0, O, 1, I, L). Trocar o nome da barbearia não invalida códigos já emitidos.

#### Scenario: Nome com palavra genérica
- **WHEN** a barbearia se chama "MJ Barbearia"
- **THEN** a sigla é `MJ` e as carteirinhas novas começam com `MJ-`
