# Plataforma e publicação

## Purpose

Descrever a camada de dados, a sonda de saúde e a imagem de produção. Documentado em 19/12/2026, com
as mudanças de build do commit 0df0379.

## Requirements

### Requirement: Escolha do driver de dados

O sistema SHALL usar o Supabase quando existirem a URL (`SUPABASE_URL` ou
`NEXT_PUBLIC_SUPABASE_URL`) e `SUPABASE_SERVICE_ROLE_KEY`, lidas em tempo de execução. Sem elas SHALL
usar dados de demonstração em memória.

#### Scenario: Sem variáveis do banco

- **WHEN** o app sobe sem as variáveis do Supabase
- **THEN** o site funciona com dados de demonstração, perdidos quando o processo reinicia

### Requirement: Demonstração sem CPF

O driver de demonstração SHALL guardar só o celular dos clientes. Por isso, nele a entrada do
cliente em `/entrar` é recusada por cadastro incompleto; a conta abre ao assinar um plano da MJ.

#### Scenario: Entrar com celular na demonstração

- **WHEN** um celular conhecido é informado em `/entrar` no driver de demonstração
- **THEN** a tela avisa que o cadastro está incompleto

### Requirement: Sonda de saúde

`/api/health` SHALL responder `ok`, o driver ativo e avisos de configuração, sem consultar o banco e
sem expor valores de variáveis.

#### Scenario: Banco fora do ar

- **WHEN** o Supabase está indisponível
- **THEN** a sonda continua respondendo `ok` e o container não é reiniciado por isso

#### Scenario: Configuração incompleta em produção

- **WHEN** falta `POC_SESSION_SECRET` em produção
- **THEN** a resposta traz um aviso com o nome da variável

### Requirement: Imagem de produção

A imagem SHALL ter dois estágios, com instalação, build e limpeza na mesma camada, e levar à imagem
final só a saída standalone, `static` e `public`. O processo MUST rodar com usuário sem privilégios
na porta 3000.

#### Scenario: Variáveis no build

- **WHEN** a imagem é gerada
- **THEN** nenhuma variável do Supabase é necessária e a mesma imagem serve para qualquer ambiente

### Requirement: Criação do primeiro dono por script

O primeiro dono de uma barbearia SHALL ser criado por `scripts/criar-dono.ts`, que recebe slug,
e-mail e nome e mostra a senha provisória só no terminal. Login já existente MUST manter a senha.

#### Scenario: Barbearia inexistente

- **WHEN** o slug informado não existe
- **THEN** o script falha e nenhum acesso é criado
