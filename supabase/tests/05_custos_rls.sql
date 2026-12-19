-- Custos: quem lê, quem grava, valores congelados e recálculo só do mês corrente.

insert into appointments (id, tenant_id, staff_id, service_id, customer_name, customer_phone, starts_at, ends_at, price_cents)
select v.id::uuid, 'a0000000-0000-4000-8000-000000000001', v.staff::uuid, (select id from services where tenant_id = 'a0000000-0000-4000-8000-000000000001' order by sort_order limit 1),
       'Teste Custos', '11999990009', m.at, m.at + interval '30 minutes', 5000
from (values
  ('e0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000002', 0, time '03:00'),
  ('e0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000001', 0, time '03:00'),
  ('e0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000001', 0, time '04:00'),
  ('e0000000-0000-4000-8000-000000000004', 'b0000000-0000-4000-8000-000000000001', -1, time '03:00'),
  ('e0000000-0000-4000-8000-000000000005', 'b0000000-0000-4000-8000-000000000001', 0, time '05:00')
) v (id, staff, mes, hora)
cross join lateral (
  select (date_trunc('month', timezone('America/Sao_Paulo', now())) + v.mes * interval '1 month' + v.hora) at time zone 'America/Sao_Paulo' as at
) m;
update appointments set status = 'no_show' where id = 'e0000000-0000-4000-8000-000000000005';

insert into customer_memberships (id, tenant_id, customer_id, plan_id, member_code)
select 'f0000000-0000-4000-8000-0000000000a1', 'a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-0000000000a1',
       (select id from plans where tenant_id = 'a0000000-0000-4000-8000-000000000001' limit 1), 'CUSTOS-1';

create or replace function custo_de (a text) returns text language sql as $$
  select concat_ws('/', payment_method, charged_cents, fee_cents, commission_cents) from appointment_costs where appointment_id = a::uuid $$;

do $$
declare
  dono_a constant text := '10000000-0000-4000-8000-000000000001';
  ger_a  constant text := '20000000-0000-4000-8000-000000000001';
  bar_a  constant text := '20000000-0000-4000-8000-000000000002';
  dono_b constant text := '20000000-0000-4000-8000-000000000003';
  a1 constant text := 'e0000000-0000-4000-8000-000000000001';
  a2 constant text := 'e0000000-0000-4000-8000-000000000002';
  a3 constant text := 'e0000000-0000-4000-8000-000000000003';
  a4 constant text := 'e0000000-0000-4000-8000-000000000004';
  a5 constant text := 'e0000000-0000-4000-8000-000000000005';
  salvar constant text := $q$select save_finance_settings('a0000000-0000-4000-8000-000000000001', 0, 1, 2, %s, %s, 26, '[{"staff_id":"b0000000-0000-4000-8000-000000000001","pct":50},{"staff_id":"b0000000-0000-4000-8000-000000000002","pct":40}]')$q$;
  concluir constant text := 'select complete_appointment(%L, %L)';
  receber constant text := $q$select receive_membership_payment('f0000000-0000-4000-8000-0000000000a1', %s, 10000, 'credito', current_date, %L)$q$;
  mes constant text := $q$date_trunc('month', timezone('America/Sao_Paulo', now()))::date$q$;
  t text;
begin
  raise notice '— custos: regras —';
  perform assert_eq(outcome_as(bar_a, format(salvar, 5, 'true')), 'recusou', 'barbeiro não salva taxas');
  perform assert_eq(outcome_as(dono_b, format(salvar, 5, 'true')), 'recusou', 'dono B não salva taxas de A');
  perform assert_eq(outcome_as(ger_a, format(salvar, 5, 'true')), 'aceitou', 'gerente salva taxas');
  perform assert_eq(outcome_as(dono_a, format(salvar, 101, 'true')), 'recusou', 'taxa acima de 100 é recusada');
  perform assert_eq(outcome_as(dono_b, $q$select save_finance_settings('a0000000-0000-4000-8000-0000000000b2', 0, 0, 0, 0, true, 26, '[{"staff_id":"b0000000-0000-4000-8000-000000000001","pct":1}]')$q$), 'recusou', 'dono B não muda comissão de profissional de A');

  raise notice '— custos: concluir atendimento —';
  perform assert_eq(outcome_as(bar_a, format(concluir, a2, 'pix')), 'recusou', 'barbeiro não conclui o do colega');
  perform assert_eq(outcome_as(dono_b, format(concluir, a2, 'pix')), 'recusou', 'dono B não conclui atendimento de A');
  perform assert_eq(outcome_as(dono_a, format(concluir, a1, 'cheque')), 'recusou', 'forma inventada é recusada');
  perform assert_eq(outcome_as(dono_a, format(concluir, a5, 'pix')), 'recusou', 'quem não veio não é concluído');
  perform assert_eq(outcome_as(bar_a, format(concluir, a1, 'credito')), 'aceitou', 'barbeiro conclui o próprio');
  perform assert_eq((select status::text from appointments where id = a1::uuid), 'completed', 'fica atendido');
  perform assert_eq(custo_de(a1), 'credito/5000/250/1900', 'taxa 2,50 e comissão (50 - 2,50) x 40%');
  perform assert_eq(outcome_as(bar_a, format(concluir, a1, 'pix')), 'recusou', 'barbeiro não troca a forma já registrada');
  perform assert_eq(outcome_as(dono_a, format(concluir, a2, 'plano')), 'aceitou', 'dono conclui pelo plano');
  perform assert_eq(custo_de(a2), 'plano/0/0/0', 'plano não cobra, sem taxa e sem comissão');
  perform assert_eq(outcome_as(dono_a, format(concluir, a3, 'credito')), 'aceitou', 'dono conclui no crédito');
  perform assert_eq(outcome_as(dono_a, format(concluir, a4, 'credito')), 'aceitou', 'dono conclui um do mês passado');

  raise notice '— custos: mensalidade —';
  perform assert_eq(outcome_as(bar_a, format(receber, mes, null)), 'recusou', 'barbeiro não recebe mensalidade');
  perform assert_eq(outcome_as(dono_b, format(receber, mes, null)), 'recusou', 'dono B não recebe mensalidade de A');
  perform assert_eq(outcome_as(dono_a, format(receber, mes, 'b0000000-0000-4000-8000-0000000000b2')), 'recusou', 'comissão não vai para profissional de B');
  perform assert_eq(outcome_as(ger_a, format(receber, mes, 'b0000000-0000-4000-8000-000000000001')), 'aceitou', 'gerente recebe mensalidade');
  perform assert_eq(outcome_as(dono_a, format(receber, mes, null)), 'recusou', 'a mesma mensalidade não entra duas vezes');
  perform assert_eq(outcome_as(dono_a, format(receber, mes || $q$ - interval '1 month'$q$, 'b0000000-0000-4000-8000-000000000001')), 'recusou', 'mês precisa ser data');
  perform assert_eq(outcome_as(dono_a, format(receber, '(' || mes || $q$ - interval '1 month')::date$q$, 'b0000000-0000-4000-8000-000000000001')), 'aceitou', 'mensalidade do mês passado');

  raise notice '— custos: recálculo só do mês corrente —';
  perform assert_eq(outcome_as(dono_a, format(salvar, 10, 'false')), 'aceitou', 'dono muda taxa e regra');
  perform assert_eq(custo_de(a1), 'credito/5000/500/2000', 'mês corrente recalculado');
  perform assert_eq(custo_de(a2), 'plano/0/0/0', 'plano segue zerado');
  perform assert_eq(custo_de(a4), 'credito/5000/250/2375', 'mês passado congelado');
  perform assert_eq(outcome_as(dono_a, format(concluir, a4, 'credito')), 'aceitou', 'repetir o mesmo pedido é aceito');
  perform assert_eq(custo_de(a4), 'credito/5000/250/2375', 'e não mexe no que estava congelado');
  select string_agg(fee_cents || '/' || commission_cents, ' ' order by ref_month) into t from membership_payments;
  perform assert_eq(t, '500/4750 1000/5000', 'mensalidade: passada congelada, corrente recalculada');

  raise notice '— custos: despesas —';
  perform assert_eq(outcome_as(ger_a, $q$insert into recurring_expenses (id, tenant_id, name, category, amount_cents, due_day) values ('ab000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'Aluguel', 'Aluguel', 200000, 5)$q$), 'aceitou', 'gerente cadastra conta fixa');
  perform assert_eq(outcome_as(bar_a, $q$insert into recurring_expenses (tenant_id, name, category, amount_cents, due_day) values ('a0000000-0000-4000-8000-000000000001', 'Xis', 'Aluguel', 1, 5)$q$), 'recusou', 'barbeiro não cadastra conta fixa');
  perform assert_eq(outcome_as(dono_a, $q$insert into expenses (tenant_id, recurring_id, spent_on, category, description, amount_cents, payment_method) values ('a0000000-0000-4000-8000-000000000001', 'ab000000-0000-4000-8000-000000000001', '2026-11-03', 'Aluguel', 'Aluguel', 200000, 'pix')$q$), 'aceitou', 'paga a conta fixa');
  perform assert_eq(outcome_as(dono_a, $q$insert into expenses (tenant_id, recurring_id, spent_on, category, description, amount_cents, payment_method) values ('a0000000-0000-4000-8000-000000000001', 'ab000000-0000-4000-8000-000000000001', '2026-11-28', 'Aluguel', 'Aluguel', 200000, 'pix')$q$), 'recusou', 'não paga duas vezes no mesmo mês');
  perform assert_eq(outcome_as(dono_a, $q$insert into expenses (tenant_id, recurring_id, spent_on, category, description, amount_cents, payment_method) values ('a0000000-0000-4000-8000-000000000001', 'ab000000-0000-4000-8000-000000000001', '2026-12-03', 'Aluguel', 'Aluguel', 200000, 'pix')$q$), 'aceitou', 'no mês seguinte paga de novo');
  perform assert_eq(outcome_as(dono_b, $q$insert into expenses (tenant_id, recurring_id, spent_on, category, description, amount_cents, payment_method) values ('a0000000-0000-4000-8000-0000000000b2', 'ab000000-0000-4000-8000-000000000001', '2026-10-03', 'Aluguel', 'Aluguel', 1, 'pix')$q$), 'recusou', 'B não aponta para conta fixa de A');
  perform assert_eq(outcome_as(dono_b, $q$insert into expenses (tenant_id, spent_on, category, description, amount_cents, payment_method) values ('a0000000-0000-4000-8000-000000000001', '2026-10-03', 'Aluguel', 'Intruso', 1, 'pix')$q$), 'recusou', 'dono B não lança despesa em A');
  select id::text into t from expenses where spent_on = '2026-11-03';
  perform assert_eq(outcome_as(bar_a, format('select cancel_expense(%L)', t)), 'recusou', 'barbeiro não cancela despesa');
  perform assert_eq(outcome_as(dono_b, format('select cancel_expense(%L)', t)), 'recusou', 'dono B não cancela despesa de A');
  perform assert_eq(outcome_as(dono_a, $q$delete from expenses$q$), 'recusou', 'despesa não é apagada');
  perform assert_eq(outcome_as(dono_a, $q$update appointment_costs set fee_cents = 0$q$), 'recusou', 'nem o dono altera taxa direto');

  raise notice '— custos: leitura —';
  foreach t in array array['finance_settings', 'staff_commissions', 'recurring_expenses', 'expenses', 'membership_payments', 'appointment_costs'] loop
    perform assert_eq((visible_rows('authenticated', dono_a, t) > 0)::text, 'true', 'dono A lê ' || t);
    perform assert_eq((visible_rows('authenticated', ger_a, t) > 0)::text, 'true', 'gerente lê ' || t);
    perform assert_eq(visible_rows('authenticated', bar_a, t)::text, '0', 'barbeiro NÃO lê ' || t);
    perform assert_eq(visible_rows('authenticated', dono_b, t)::text, '0', 'dono B NÃO lê ' || t);
    perform assert_eq(has_table_privilege('anon', t, 'select')::text, 'false', 'anon sem acesso a ' || t);
    perform assert_eq((select relrowsecurity::text from pg_class where oid = t::regclass), 'true', 'RLS ligada em ' || t);
  end loop;
end $$;
