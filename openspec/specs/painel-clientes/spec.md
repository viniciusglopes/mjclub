# painel-clientes Specification

## Purpose
Cadastro de clientes da barbearia e planos lançados no balcão, com mascaramento de
dados pessoais por papel. Documentado em 01/01/2027 a partir de
`src/app/painel/actions.ts`, `src/lib/painel/rules.ts` e
`supabase/migrations/20261030120200_f2_produtos_vendas_clientes.sql`.

## Requirements

### Requirement: Cadastro de cliente
Dono e Gerente SHALL cadastrar clientes com nome (mín. 2) e ao menos telefone
(10 a 13 dígitos) ou CPF (com dígitos verificadores válidos). Telefone e CPF MUST ser
únicos por barbearia.

#### Scenario: CPF repetido
- **WHEN** já existe cliente com o mesmo CPF na barbearia
- **THEN** o campo mostra "Já há cliente com este CPF."

### Requirement: Mascaramento por papel
O CPF completo SHALL ser visível só para o Dono; os demais veem `***.***.**X-XX`. O
telefone completo é visível para Dono e Gerente; o Barbeiro vê só os 4 últimos
dígitos. Quando o Gerente salva sem mexer no CPF mascarado, o CPF gravado MUST ser
mantido.

#### Scenario: Gerente edita cliente
- **WHEN** o gerente salva o cliente com o CPF ainda mascarado
- **THEN** o CPF gravado não muda

### Requirement: Plano lançado no balcão
Ao salvar o cliente com um plano, o sistema SHALL criar a assinatura de balcão com
`member_code` da sigla da barbearia e fim de período opcional (23:59:59 em Brasília),
ou atualizar a existente. Cada cliente MUST ter no máximo uma assinatura de balcão
ativa. Dono e Gerente podem cancelar a assinatura. Esse plano também dá desconto no
agendamento online feito com o celular do cliente.

#### Scenario: Cliente já no clube
- **WHEN** tenta-se criar segunda assinatura ativa para o mesmo cliente
- **THEN** a tela mostra "Este cliente já está no clube."
