# Site público da barbearia

## Purpose

Dar a cada barbearia um endereço próprio em `mjclub.com.br/<slug>`, com a marca, os serviços, a equipe e os planos dela. Documentado em 20/12/2026 a partir do código do commit f16f708.

## Requirements

### Requirement: Endereço por slug
O site `/<slug>` SHALL abrir apenas para barbearia ativa. Slugs têm de 3 a 40 caracteres, com minúsculas, números e hífen sem repetição, e MUST não coincidir com palavras reservadas do produto.

#### Scenario: Slug reservado, inexistente ou inativo
- **WHEN** o endereço não corresponde a uma barbearia ativa com slug válido
- **THEN** a página responde 404

### Requirement: Página da barbearia
A página SHALL mostrar nome, frase, WhatsApp, endereço, fotos ativas, tabela de serviços ativos, equipe ativa e planos, com links para agendar.

#### Scenario: Falha ao ler as fotos
- **WHEN** a consulta de fotos falha
- **THEN** a página abre sem as fotos

### Requirement: Cor da marca legível
O site SHALL usar a cor da barbearia e ajustar as variações de texto para manter contraste. Só cor hexadecimal de 6 dígitos MUST ser aceita, com uma cor padrão no lugar das inválidas.

#### Scenario: Cor escura escolhida
- **WHEN** a cor da marca é usada como texto sobre o fundo escuro
- **THEN** o sistema clareia a variação do texto até dar leitura

### Requirement: Links antigos da MJ Barbearia
Os endereços `/agendar`, `/agendar/confirmado/<id>`, `/clube` e `/clube/parceiros` SHALL redirecionar de forma permanente para os equivalentes em `/mjbarbearia`.

#### Scenario: Link antigo com serviço
- **WHEN** alguém abre `/agendar` com parâmetros
- **THEN** é levado ao endereço novo com os mesmos parâmetros

### Requirement: Entrada conforme a barbearia
O cabeçalho e o rodapé SHALL oferecer Entrar ou Minha conta na MJ Barbearia e, nas demais, Agendar no cabeçalho e Área da equipe no rodapé.

#### Scenario: Cliente conectado na MJ
- **WHEN** há sessão de cliente no site da MJ Barbearia
- **THEN** o cabeçalho mostra Minha conta
