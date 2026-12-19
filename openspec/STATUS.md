# Status do MJClub

Atualizado em 19/12/2026, a partir do código em `claude/mjclub-saas-poc-vo6dg9` (commit c04604a).
"No código" quer dizer confirmado no repositório; o ambiente publicado não foi testado aqui.

| Funcionalidade | Status | Referência |
|---|---|---|
| Endereço por barbearia, slugs reservados | no código | specs/enderecos-barbearias |
| Página do produto com 3D, simulador e proposta de parceiro | no código (ES-0328) | specs/site-produto |
| Interesse de barbearias | no código | specs/interesse-barbearias |
| Site da barbearia | no código (ES-0328) | specs/site-barbearia |
| Agendamento, preenchido para quem tem sessão | no código (ES-0334) | specs/agendamento-online |
| Planos e assinatura sem cobrança | no código | specs/clube-planos |
| Entrar único e Minha conta, só da MJ | no código (ES-0333) | specs/conta-cliente |
| Parceiros e resgates | parcial: falta entrada para o parceiro | specs/parceiros-resgates |
| Login e acessos da equipe | no código (ES-0331) | specs/painel-acesso |
| Painel: agenda, serviços, equipe, horários, fotos | no código | specs/painel-agenda-equipe |
| Painel: clientes, produtos e vendas | no código | specs/painel-clientes-vendas |
| Painel antigo `/admin` | sem entrada nova desde o ES-0333 | specs/admin-legado |
| RLS e isolamento entre barbearias | nas migrations | specs/isolamento-dados |
| Drivers, sonda e imagem Docker | no código | specs/plataforma-publicacao |

## Lacunas observadas

- `/parceiro` e `/admin` dependem de sessões que nenhuma tela cria mais (commit 06ecb2a).
- A assinatura online na MJ abre sessão só com o celular, sem a confirmação usada em `/entrar`.
- Quem só agendou ou só assinou pelo site não consegue voltar por `/entrar` até a barbearia
  completar o cadastro com celular e CPF.
- Assinatura feita no site não aparece nos clientes do painel.
- A cota dos planos não é controlada e a validade não encerra o plano.
- `schedule_exceptions` (folgas) existe no banco, mas não tem tela nem entra nos horários livres.
- A confirmação do agendamento não confere de novo a grade nem se o horário já passou; só a
  sobreposição é barrada.
- Agendamento pelo painel grava preço de tabela, sem desconto do clube.
- README e `docs/` ainda descrevem a entrada antiga e o build em três estágios.

## Histórico

- 19/12/2026: pasta openspec criada, com 14 specs, cobrindo os commits 8c7e2e5 a c04604a.
