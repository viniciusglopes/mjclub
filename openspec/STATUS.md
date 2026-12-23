# Status da documentação OpenSpec

Fonte da verdade: o código da branch `claude/mjclub-saas-poc-vo6dg9`.

## Capacidades

| Spec | Cobre |
| --- | --- |
| `pagina-produto` | Página `/`, botão Entrar no topo, preço, cadastro de interesse e proposta de parceiro |
| `site-barbearia` | Site `/<slug>`, marca e redirecionamentos |
| `agendamento-online` | Agendamento público e preço de membro |
| `clube-beneficios` | Planos, assinatura pelo site, parceiros e resgates |
| `conta-cliente` | `/entrar` e `/minha-conta` |
| `painel-acesso` | Login, papéis e acessos da equipe |
| `painel-agenda` | Agenda e forma de pagamento do atendimento |
| `painel-cadastros` | Serviços, profissionais, horários, dados e fotos |
| `painel-clientes` | Clientes e clube pelo balcão |
| `painel-vendas` | Produtos e vendas |
| `painel-custos` | Custos, despesas, mensalidades e ajustes |
| `isolamento-dados` | Separação entre barbearias e RLS |
| `areas-legadas` | `/admin` e `/parceiro` |
| `operacao` | Ambiente, sonda de saúde e imagem |

## Lacunas conhecidas no código

- `/admin` e `/parceiro` exigem sessões que nenhuma tela cria hoje; por isso não há tela acessível para o parceiro validar código.
- `schedule_exceptions` existe no banco, mas não entra no cálculo de horários livres.
- Assinatura feita pelo site (`memberships`) não aparece em Clientes nem em Mensalidades do painel (`customer_memberships`).
- O agendamento público não confere de novo, ao confirmar, se o horário enviado está na grade ou no futuro; só a sobreposição é barrada pelo banco.
- O uso das cotas dos planos não é controlado pelo sistema.

## Histórico

- 20/12/2026: pasta criada, com 14 specs mapeadas do código no commit f16f708, incluindo os custos da barbearia e a forma de pagamento na agenda (ES-0342).
- 21/12/2026: pasta refeita a partir da atualização de 20/12 (que ficou na branch `openspec/auto-2026-12-20`, fora da branch padrão); `pagina-produto` ganhou o botão Entrar no topo (commit 10b2916, ES-0353).
- 22/12/2026: sem commits novos na branch padrão; pasta restaurada da atualização de 21/12 (branch `openspec/auto-2026-12-21`, d1bc85b), que foi escrita sobre o mesmo código (HEAD 10b2916). Nenhuma spec mudou.
- 23/12/2026: sem commits novos na branch padrão; pasta restaurada da atualização de 22/12 (branch `openspec/auto-2026-12-22`, 27a181f), escrita sobre o mesmo código (HEAD 10b2916). Nenhuma spec mudou.
