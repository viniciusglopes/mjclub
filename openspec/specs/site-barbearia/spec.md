# Site da barbearia

## Purpose

Dar a cada barbearia uma página pública em `/<slug>` com serviços, equipe, fotos e clube.
Documentado em 19/12/2026 a partir dos commits 8c7e2e5 e 06ecb2a.

## Requirements

### Requirement: Página inicial com dados da barbearia

A página SHALL mostrar nome, frase, WhatsApp, endereço, fotos ativas, serviços ativos com preço e
duração, profissionais ativos e planos ativos. Seções ou dados opcionais vazios SHALL ser omitidos
ou trocados por um aviso.

#### Scenario: Escolher um serviço

- **WHEN** a pessoa toca em um serviço da tabela
- **THEN** vai para o agendamento com esse serviço já escolhido

#### Scenario: Barbearia sem serviços

- **WHEN** não há serviço ativo
- **THEN** a página avisa que os serviços ainda estão sendo cadastrados

#### Scenario: Falha ao ler fotos

- **WHEN** a leitura das fotos falha
- **THEN** a página abre sem a faixa de fotos

### Requirement: Preço do clube na vitrine

A tabela SHALL mostrar o preço com clube somente quando o plano em destaque, ou o primeiro plano
na falta dele, deixar o serviço mais barato que a tabela.

#### Scenario: Plano sem desconto

- **WHEN** o plano de referência não reduz o preço do serviço
- **THEN** só o preço de tabela aparece

### Requirement: Cor da marca sempre legível

O site SHALL usar a cor da barbearia, ajustando as versões para texto até atingir contraste de
leitura. Valor que não seja hexadecimal de seis dígitos MUST ser trocado pela cor padrão.

#### Scenario: Cor inválida no banco

- **WHEN** a cor gravada não é um hexadecimal de seis dígitos
- **THEN** a página usa a cor padrão

### Requirement: Cabeçalho conforme a barbearia e a sessão

Na MJ Barbearia o cabeçalho SHALL mostrar "Entrar" ou, para cliente com sessão, "Minha conta". Nas
demais SHALL mostrar "Agendar", e o rodapé SHALL levar a equipe para `/painel/entrar`. O rodapé da
MJ SHALL mostrar um único "Entrar" para cliente e equipe (commit 06ecb2a).

#### Scenario: Cliente da MJ com sessão

- **WHEN** um cliente com sessão abre a página da MJ
- **THEN** o botão do topo é "Minha conta"

#### Scenario: Outra barbearia

- **WHEN** a página é de uma barbearia que não é a MJ
- **THEN** o botão do topo é "Agendar" e o rodapé mostra "Área da equipe"

### Requirement: Mascote só na MJ

O mascote com colete da MJ SHALL aparecer somente no site da MJ; as demais barbearias SHALL
mostrar o selo com a própria sigla.

#### Scenario: Site de outra barbearia

- **WHEN** a barbearia não é a MJ
- **THEN** a abertura mostra o selo com as iniciais dela

### Requirement: Metadados por barbearia

Cada site SHALL ter título, descrição, endereço canônico e dados de compartilhamento com o nome da
própria barbearia.

#### Scenario: Título da página inicial

- **WHEN** a página inicial da barbearia é aberta
- **THEN** o título é "<nome> · agende online"
