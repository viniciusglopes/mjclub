# painel-cadastros

> Documentado em 28/12/2026 a partir do commit 10b2916.
> Código: `src/app/painel/actions.ts`, `src/app/painel/[slug]/{servicos,equipe,horarios,barbearia,produtos}/`, `supabase/migrations/20261030120000_f2_papeis_e_rls.sql`, `supabase/migrations/20261030120100_f2_fotos_barbearia.sql`.

## Purpose

Cadastros da barbearia feitos no painel por dono e gerente: serviços, profissionais, grade semanal, dados e fotos da barbearia e produtos.

## Requirements

### Requirement: Serviços

Dono e gerente SHALL criar e editar serviço com nome (mínimo 2), duração de 1 a 600 minutos, preço em reais e preço de membro opcional, e ativar ou desativar.

#### Scenario: Valor inválido
- **WHEN** o preço não é um valor em reais reconhecível (ex.: "abc")
- **THEN** o campo mostra "Valor inválido. Ex.: 35,00"

### Requirement: Profissionais e grade semanal

Dono e gerente SHALL cadastrar profissional (nome, apelido, bio, ativo, serviços que faz) e salvar a grade semanal inteira de uma vez, com início e fim `HH:MM` por dia marcado e fim depois do início. O barbeiro vê a tela de horários só para leitura. O banco MUST recusar vínculo entre registros de barbearias diferentes.

#### Scenario: Fim antes do início
- **WHEN** um dia é salvo com fim igual ou anterior ao início
- **THEN** o dia mostra "O fim precisa ser depois do início." e nada é salvo

### Requirement: Dados e fotos da barbearia

Dono e gerente SHALL editar nome, frase, WhatsApp, endereço e cor da marca; a cor MUST ter contraste de pelo menos 4,5 com o fundo escuro do painel. Slug e ativo não são editáveis pelo painel. Fotos: até 12 por barbearia, até 3 MB, conteúdo conferido pelos bytes (JPG, PNG ou WebP), gravadas no bucket `tenant-photos`; remover desativa a foto.

#### Scenario: Cor escura demais
- **WHEN** o gerente escolhe uma cor com contraste menor que 4,5
- **THEN** a cor é recusada com aviso de que ficaria ilegível

#### Scenario: Arquivo disfarçado de imagem
- **WHEN** o arquivo enviado não começa com a assinatura de JPG, PNG ou WebP
- **THEN** o envio é recusado com "Use JPG, PNG ou WebP."

### Requirement: Produtos

Dono e gerente SHALL cadastrar produto com nome, preço e estoque opcional (inteiro não negativo; vazio = não controla estoque). Produto não é apagado, é desativado.

#### Scenario: Estoque negativo
- **WHEN** o estoque informado é -1
- **THEN** o campo mostra "Número inteiro, ou vazio para não controlar."
