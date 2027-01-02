# painel-cadastros Specification

## Purpose
Cadastros da barbearia no painel: serviços, profissionais, horários de trabalho, dados
da barbearia e fotos. Documentado em 01/01/2027 a partir de `src/app/painel/actions.ts`
e das páginas em `src/app/painel/[slug]`.

## Requirements

### Requirement: Serviços
Dono e Gerente SHALL cadastrar e editar serviços com nome (mín. 2), duração de 1 a 600
minutos, preço em reais (aceita "35,90" ou "R$ 1.234,50"), preço de membro opcional e
ativo/inativo.

#### Scenario: Duração inválida
- **WHEN** a duração é 0 ou maior que 600
- **THEN** o campo mostra "Minutos, de 1 a 600." e nada é salvo

### Requirement: Profissionais
Dono e Gerente SHALL cadastrar profissionais (nome, apelido, bio, ativo) e os serviços
que cada um faz. O banco MUST recusar vínculo entre serviço e profissional de
barbearias diferentes.

#### Scenario: Vínculo entre tenants
- **WHEN** alguém tenta ligar um profissional a serviço de outra barbearia
- **THEN** o banco recusa com "Serviço e profissional são de barbearias diferentes."

### Requirement: Horários de trabalho
Dono e Gerente SHALL definir a grade semanal por profissional (uma janela por dia,
`HH:MM`), com fim depois do início; a gravação substitui a grade pela função
`save_work_schedule`. O Barbeiro só visualiza.

#### Scenario: Fim antes do início
- **WHEN** um dia tem fim igual ou anterior ao início
- **THEN** o dia mostra "O fim precisa ser depois do início." e nada é salvo

### Requirement: Dados da barbearia e cor
Dono e Gerente SHALL editar nome, slogan, WhatsApp, endereço e cor. A cor MUST ser
`#rrggbb` com contraste de ao menos 4,5:1 contra o fundo escuro do painel.

#### Scenario: Cor escura demais
- **WHEN** a cor escolhida não dá contraste 4,5:1
- **THEN** a gravação é recusada com aviso de cor escura demais

### Requirement: Fotos da barbearia
Dono e Gerente SHALL enviar até 12 fotos de até 3 MB, no bucket `tenant-photos`,
numa pasta com o id do tenant. O tipo MUST ser conferido pelo conteúdo (JPG, PNG ou
WebP), não pelo tipo declarado. Remover foto a desativa.

#### Scenario: Arquivo que não é imagem
- **WHEN** o arquivo enviado não tem assinatura de JPG, PNG ou WebP
- **THEN** a tela mostra "Use JPG, PNG ou WebP." e nada é enviado
