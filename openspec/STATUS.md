# STATUS do OpenSpec (mjclub)

- 31/12/2026: openspec criado (init) e 9 specs mapeadas do código em HEAD 10b2916: site-produto, site-barbearia, agendamento-publico, clube-beneficios, acesso-cliente, paineis-legados, painel-equipe, painel-custos, saude-operacao. Validate 9/9.
  - Em aberto: nenhuma rota grava mais sessão `staff` ou `partner`, então /admin e /parceiro redirecionam sempre para /entrar; `schedule_exceptions` (folgas) não entra no cálculo de horários livres; createRedemption não confere a janela de validade da oferta. Precisam de decisão do Vinicius.
