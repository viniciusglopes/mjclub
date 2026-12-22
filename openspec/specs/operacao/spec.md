# Operação e ambiente

## Purpose

Definir como a aplicação escolhe a fonte de dados, informa a própria saúde e se comporta quando falta configuração. Documentado em 20/12/2026 a partir do código do commit f16f708.

## Requirements

### Requirement: Fonte de dados do site
O site SHALL usar o Supabase quando a URL (`SUPABASE_URL` ou `NEXT_PUBLIC_SUPABASE_URL`) e `SUPABASE_SERVICE_ROLE_KEY` existem. Sem elas, MUST usar dados de demonstração em memória.

#### Scenario: Ambiente local sem variáveis
- **WHEN** a aplicação sobe sem as variáveis do Supabase
- **THEN** o site funciona com os dados de exemplo e nada é gravado em banco

### Requirement: Sonda de saúde
A rota `/api/health` SHALL responder sem consultar o banco, com o driver em uso e avisos de configuração faltando em produção.

#### Scenario: Banco indisponível
- **WHEN** o Supabase está fora do ar
- **THEN** a sonda continua respondendo `ok` e o container não é reiniciado por isso

### Requirement: Chave do painel em produção
A constante `PAINEL_NO_AR` SHALL controlar se `/painel` fica público em produção. Hoje ela está ligada.

#### Scenario: Painel desligado
- **WHEN** a constante está desligada em produção
- **THEN** `/painel` responde 404

### Requirement: Imagem sem variáveis do banco
A imagem Docker SHALL ser montada sem variáveis do Supabase, lidas só em tempo de execução, e MUST rodar com usuário sem privilégios na porta 3000.

#### Scenario: Trocar de ambiente
- **WHEN** a mesma imagem sobe com outras variáveis
- **THEN** ela usa o outro banco sem novo build

### Requirement: Erro sem jargão
Falha ao carregar uma página SHALL mostrar um aviso simples com opção de tentar de novo, e erro do banco no painel MUST ir para o log sem aparecer na tela.

#### Scenario: Erro desconhecido ao salvar
- **WHEN** o banco devolve um erro não previsto no painel
- **THEN** a tela mostra "Não foi possível salvar. Tente de novo em instantes."
