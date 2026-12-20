# Clientes do painel

## Purpose

Manter o cadastro de clientes de cada barbearia e colocar clientes no clube pelo balcão, protegendo telefone e CPF conforme o papel de quem consulta. Documentado em 20/12/2026 a partir do código do commit f16f708.

## Requirements

### Requirement: Cadastro de cliente
Dono e gerente SHALL cadastrar e editar clientes com nome, telefone, CPF e observação. Ao menos telefone ou CPF MUST ser informado, o CPF precisa ser válido, e os dois são únicos dentro da barbearia.

#### Scenario: Telefone repetido
- **WHEN** já existe cliente da barbearia com o mesmo telefone
- **THEN** o formulário mostra "Já há cliente com este telefone."

### Requirement: Telefone e CPF por papel
O CPF completo SHALL aparecer só para o dono, e o telefone completo só para dono e gerente. O barbeiro MUST consultar a visão `customers_masked`, que já sai mascarada do banco.

#### Scenario: Gerente edita cliente com CPF
- **WHEN** o gerente salva sem mexer no CPF mascarado
- **THEN** o CPF gravado é mantido

#### Scenario: Barbeiro abre Clientes
- **WHEN** um barbeiro abre a lista
- **THEN** vê só clientes ativos, com nome, telefone ou CPF mascarado e plano, sem poder editar

### Requirement: Busca e filtro
A lista SHALL ter busca e o filtro "No clube". Dono e gerente buscam por nome, telefone ou CPF, e o barbeiro só por nome.

#### Scenario: Busca por números
- **WHEN** dono ou gerente digita ao menos 3 números
- **THEN** a busca também procura no telefone e no CPF

### Requirement: Clube pelo balcão
Dono e gerente SHALL colocar o cliente em um plano ativo, com validade sugerida de 30 dias, trocar o plano ou a validade e tirar do clube. A assinatura fica em `customer_memberships`, recebe um código de carteirinha, e cada cliente MUST ter no máximo uma ativa.

#### Scenario: Entrar no clube
- **WHEN** um plano é escolhido para cliente sem assinatura
- **THEN** a assinatura ativa é criada com um código iniciado pela sigla da barbearia

#### Scenario: Tirar do clube
- **WHEN** a assinatura é cancelada
- **THEN** ela fica guardada como cancelada e o cliente continua cadastrado
