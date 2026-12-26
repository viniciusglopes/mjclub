# STATUS do OpenSpec — MJCLUB

## Histórico

- 26/12/2026: openspec iniciado pela rotina noturna. 11 specs criadas a partir do código do commit 10b2916 (site-produto, site-barbearia, agendamento-online, clube-beneficios, acesso-cliente, areas-legadas, painel-acesso-equipe, painel-agenda, painel-cadastros-vendas, painel-custos, plataforma-dados). Sem changes. Validate: 11/11.

## Dúvidas abertas (precisam do Vinicius)

- `/admin` e `/parceiro` exigem sessão `staff`/`partner`, mas desde o "Entrar" único (ES-0333) nenhum fluxo cria essas sessões. As duas áreas legadas parecem inacessíveis, inclusive a validação de código no balcão do parceiro. Aposentar ou religar?
- O resgate de benefício só funciona com assinatura online; cliente com plano de balcão vê a carteirinha mas não resgata. É o comportamento desejado?
