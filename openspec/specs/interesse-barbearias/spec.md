# Interesse de barbearias

## Purpose

Receber, pela página do produto, o contato de barbearias interessadas no MJClub. Não cria conta
nem cobra. Documentado em 19/12/2026 a partir do código (commit c04604a).

## Requirements

### Requirement: Registro de interesse

O formulário "Cadastrar minha barbearia" SHALL exigir nome da barbearia, responsável e cidade
(2 a 80 caracteres), WhatsApp com DDD (10 ou 11 dígitos, aceitando o 55 na frente) e de 1 a 200
usuários, e gravar o interesse em `leads_barbearias`.

#### Scenario: Envio válido

- **WHEN** todos os campos são válidos e os limites não foram atingidos
- **THEN** o interesse é gravado e aparece "Cadastro recebido"

#### Scenario: Campo inválido

- **WHEN** um campo é inválido
- **THEN** aparece a primeira mensagem de erro e o que foi digitado continua no formulário

### Requirement: Proteção contra envio repetido e robô

O sistema SHALL recusar a partir do quarto interesse gravado pelo mesmo IP em uma hora, SHALL
gravar o mesmo WhatsApp no máximo uma vez em 24 horas e MUST ignorar, com resposta de sucesso,
envios que preencham o campo invisível. O IP MUST ser guardado apenas como hash.

#### Scenario: Mesmo WhatsApp no mesmo dia

- **WHEN** o mesmo WhatsApp é enviado de novo em menos de 24 horas
- **THEN** a pessoa vê a mensagem de sucesso e nenhum registro novo é criado

#### Scenario: Robô

- **WHEN** o campo invisível vem preenchido
- **THEN** a resposta é de sucesso e nada é gravado

### Requirement: Interessados fora da API pública

A tabela `leads_barbearias` MUST ter RLS ligada, sem policy e sem permissão para `anon` e
`authenticated`.

#### Scenario: Consulta com chave pública

- **WHEN** alguém consulta a tabela com a chave pública
- **THEN** nenhum dado é devolvido
