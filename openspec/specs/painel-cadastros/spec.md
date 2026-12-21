# Cadastros do painel: serviços, profissionais, horários e barbearia

## Purpose

Permitir que dono e gerente mantenham os dados que alimentam a agenda e o site público da barbearia. Documentado em 20/12/2026 a partir do código do commit f16f708.

## Requirements

### Requirement: Serviços
Dono e gerente SHALL criar e editar serviços com nome, descrição, duração de 1 a 600 minutos, preço, preço de membro opcional e situação. Serviço não é apagado pela tela: é desativado.

#### Scenario: Serviço desativado
- **WHEN** um serviço é marcado como indisponível
- **THEN** ele sai do site e do novo agendamento e fica no filtro Inativos

### Requirement: Profissionais da agenda
Dono e gerente SHALL criar e editar profissionais com nome, apelido, apresentação, serviços que fazem e se aparecem na agenda. Um profissional MUST poder existir sem login.

#### Scenario: Alterar serviços do profissional
- **WHEN** a lista de serviços do profissional é salva
- **THEN** os vínculos antigos são trocados pelos marcados

### Requirement: Grade semanal
Dono e gerente SHALL definir, por profissional, os dias de trabalho com um período por dia. A gravação MUST substituir a grade inteira de uma vez, pela função `save_work_schedule`.

#### Scenario: Fim antes do início
- **WHEN** o fim do período é igual ou anterior ao início
- **THEN** o formulário recusa e aponta o dia com erro

#### Scenario: Dois períodos já gravados no mesmo dia
- **WHEN** o banco tem mais de um período no dia
- **THEN** a tela mostra do início do primeiro ao fim do último, e salvar grava um período só

#### Scenario: Barbeiro consulta horários
- **WHEN** um barbeiro abre Horários
- **THEN** vê a própria grade, sem poder editar

### Requirement: Dados da barbearia
Dono e gerente SHALL editar nome, frase de apresentação, WhatsApp, endereço e cor. O endereço do site (`slug`) e a situação da barbearia MUST ficar fora do alcance do painel.

#### Scenario: Cor sem contraste
- **WHEN** a cor escolhida não tem contraste de 4,5 com o fundo escuro do painel
- **THEN** o formulário recusa e pede uma cor mais clara

### Requirement: Fotos da barbearia
Dono e gerente SHALL enviar até 12 fotos ativas de até 3 MB em JPG, PNG ou WebP. O tipo MUST ser conferido pelo conteúdo do arquivo.

#### Scenario: Arquivo que não é imagem aceita
- **WHEN** o conteúdo não é JPG, PNG nem WebP
- **THEN** o envio é recusado com "Use JPG, PNG ou WebP."

#### Scenario: Tirar foto do site
- **WHEN** a foto é retirada
- **THEN** ela é desativada e some do site, e o arquivo continua no armazenamento
