# Clube de benefícios

## Purpose

Apresentar os planos de cada barbearia, ativar a carteirinha digital do cliente e dar acesso aos benefícios em empresas parceiras. Documentado em 20/12/2026 a partir do código do commit f16f708.

## Requirements

### Requirement: Vitrine de planos
A página `/<slug>/clube` SHALL listar os planos ativos da barbearia com preço, benefícios e destaque, e as empresas parceiras ativas.

#### Scenario: Barbearia sem planos
- **WHEN** não há plano ativo
- **THEN** a página informa que os planos ainda não foram publicados

### Requirement: Assinatura pelo site sem cobrança
O cliente SHALL assinar com nome e celular com DDD. A assinatura nasce ativa, com validade de 30 dias, e nenhuma cobrança é feita no site. Ela fica em `memberships`, separada das assinaturas do balcão, e cada perfil MUST ter no máximo uma ativa por barbearia.

#### Scenario: Celular que já tem assinatura ativa
- **WHEN** o celular informado já tem assinatura ativa na barbearia
- **THEN** o plano dela é trocado e o código da carteirinha é mantido

#### Scenario: Assinatura na MJ Barbearia
- **WHEN** a assinatura é feita na MJ Barbearia
- **THEN** a sessão do cliente é aberta e ele vai para `/minha-conta`

#### Scenario: Assinatura em outra barbearia
- **WHEN** a assinatura é feita em outra barbearia
- **THEN** a confirmação aparece na própria página do clube

### Requirement: Cotas do plano fora do sistema
Os benefícios do plano SHALL ser exibidos como texto. O sistema não controla quantos serviços do plano já foram usados: o incluso é acertado na barbearia.

#### Scenario: Cliente usa um corte do plano
- **WHEN** o cliente é atendido com um serviço incluso no plano
- **THEN** nenhum saldo de uso é descontado pelo sistema

### Requirement: Rede de parceiros
A página `/<slug>/clube/parceiros` SHALL listar parceiros e ofertas ativos da barbearia, com rótulo do desconto e regras.

#### Scenario: Sem parceiros ativos
- **WHEN** não há parceiro ativo
- **THEN** a página informa que os primeiros parceiros estão chegando

### Requirement: Código de resgate
O cliente com assinatura ativa feita pelo site SHALL gerar em `/minha-conta` um código de 6 caracteres para uma oferta ativa, válido por 24 horas. O total de códigos pendentes e validados MUST respeitar o limite da oferta por membro.

#### Scenario: Limite atingido
- **WHEN** o membro já tem o número máximo de códigos pendentes ou validados da oferta
- **THEN** nenhum código novo é gerado

#### Scenario: Plano só do balcão
- **WHEN** o cliente tem apenas assinatura lançada pelo painel
- **THEN** ele vê a carteirinha, mas não os benefícios para resgate

### Requirement: Validação do código
A validação SHALL aceitar só código da própria empresa parceira, ainda pendente e dentro da validade, e MUST validar cada código uma única vez.

#### Scenario: Código usado ou vencido
- **WHEN** o código já foi usado ou passou das 24 horas
- **THEN** a validação é recusada com o motivo
