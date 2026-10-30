-- F2: papéis da equipe e isolamento entre barbearias, direto no Postgres.
-- O teste com JWT real, via PostgREST, é o scripts/painel-rls.ts.

insert into tenants (id, slug, name) values ('a0000000-0000-4000-8000-0000000000b2', 'navalha', 'Navalha');
insert into auth.users (id) values
  ('20000000-0000-4000-8000-000000000001'), -- gerente A
  ('20000000-0000-4000-8000-000000000002'), -- barbeiro A
  ('20000000-0000-4000-8000-000000000003'); -- dono B
insert into profiles (id, full_name) values
  ('20000000-0000-4000-8000-000000000001', 'Gerente A'),
  ('20000000-0000-4000-8000-000000000002', 'Barbeiro A'),
  ('20000000-0000-4000-8000-000000000003', 'Dono B');
insert into tenant_members (tenant_id, profile_id, role) values
  ('a0000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'manager'),
  ('a0000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002', 'barber'),
  ('a0000000-0000-4000-8000-0000000000b2', '20000000-0000-4000-8000-000000000003', 'owner');

update staff set profile_id = '20000000-0000-4000-8000-000000000002' where id = 'b0000000-0000-4000-8000-000000000002';
insert into staff (id, tenant_id, name) values ('b0000000-0000-4000-8000-0000000000b2', 'a0000000-0000-4000-8000-0000000000b2', 'Barbeiro B');

insert into customers (id, tenant_id, full_name, phone, cpf) values
  ('c0000000-0000-4000-8000-0000000000a1', 'a0000000-0000-4000-8000-000000000001', 'Cliente A', '11999990001', '52998224725'),
  ('c0000000-0000-4000-8000-0000000000b1', 'a0000000-0000-4000-8000-0000000000b2', 'Cliente B', '11999990001', null);
insert into products (id, tenant_id, name, price_cents, stock_qty) values
  ('d0000000-0000-4000-8000-0000000000a1', 'a0000000-0000-4000-8000-000000000001', 'Pomada A', 3000, 5),
  ('d0000000-0000-4000-8000-0000000000b1', 'a0000000-0000-4000-8000-0000000000b2', 'Pomada B', 4000, 5);

/** Roda o SQL como um usuário e diz se o banco aceitou. */
create or replace function outcome_as (sub text, sql text)
returns text language plpgsql as $$
declare n int;
begin
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', sub, true);
  execute sql;
  get diagnostics n = row_count;
  reset role;
  return case when n = 0 then 'sem efeito' else 'aceitou' end;
exception when others then
  reset role;
  return 'recusou';
end $$;

do $$
declare
  dono_a constant text := '10000000-0000-4000-8000-000000000001';
  ger_a  constant text := '20000000-0000-4000-8000-000000000001';
  bar_a  constant text := '20000000-0000-4000-8000-000000000002';
  dono_b constant text := '20000000-0000-4000-8000-000000000003';
  tenant_b constant text := 'a0000000-0000-4000-8000-0000000000b2';
begin
  raise notice '— entre barbearias —';
  perform assert_eq(visible_rows('authenticated', dono_a, 'customers')::text, '1', 'dono A vê só o cliente de A');
  perform assert_eq(visible_rows('authenticated', dono_b, 'customers')::text, '1', 'dono B vê só o cliente de B');
  perform assert_eq(visible_rows('authenticated', dono_a, 'products')::text, '1', 'dono A vê só o produto de A');
  perform assert_eq(visible_rows('authenticated', dono_b, 'appointments')::text, '0', 'dono B NÃO vê a agenda de A');
  perform assert_eq(visible_rows('authenticated', dono_b, 'customers_masked')::text, '1', 'a visão mascarada também isola');
  perform assert_eq(outcome_as(dono_a, format($q$insert into customers (tenant_id, full_name, phone) values (%L, 'Intruso', '11911112222')$q$, tenant_b)), 'recusou', 'dono A não grava cliente em B');
  perform assert_eq(outcome_as(dono_a, format($q$update products set price_cents = 1 where tenant_id = %L$q$, tenant_b)), 'sem efeito', 'dono A não altera produto de B');
  perform assert_eq(outcome_as(dono_a, $q$select register_sale('a0000000-0000-4000-8000-0000000000b2', null, null, 'pix', '[{"product_id":"d0000000-0000-4000-8000-0000000000b1","qty":1}]', gen_random_uuid())$q$), 'recusou', 'dono A não registra venda em B');
  perform assert_eq(outcome_as(dono_a, $q$select register_sale('a0000000-0000-4000-8000-000000000001', null, null, 'pix', '[{"product_id":"d0000000-0000-4000-8000-0000000000b1","qty":1}]', gen_random_uuid())$q$), 'recusou', 'dono A não vende produto de B');
  perform assert_eq(outcome_as(dono_a, $q$insert into work_schedules (tenant_id, staff_id, weekday, start_time, end_time) values ('a0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-0000000000b2', 1, '09:00', '10:00')$q$), 'recusou', 'grade não aponta para profissional de B');
  perform assert_eq(outcome_as(ger_a, $q$update tenants set slug = 'roubado' where id = 'a0000000-0000-4000-8000-000000000001'$q$), 'recusou', 'gerente não troca o slug');

  raise notice '— entre papéis —';
  perform assert_eq(visible_rows('authenticated', ger_a, 'customers')::text, '1', 'gerente lê clientes');
  perform assert_eq(visible_rows('authenticated', bar_a, 'customers')::text, '0', 'barbeiro NÃO lê a tabela de clientes');
  perform assert_eq(visible_rows('authenticated', bar_a, 'customers_masked')::text, '1', 'barbeiro lê a visão mascarada');
  perform assert_eq(visible_rows('authenticated', bar_a, 'memberships')::text, '0', 'barbeiro NÃO vê assinaturas');
  perform assert_eq(visible_rows('authenticated', bar_a, 'tenant_members')::text, '1', 'barbeiro vê só a própria linha na equipe');
  perform assert_eq(outcome_as(bar_a, $q$update services set price_cents = 1$q$), 'sem efeito', 'barbeiro não altera serviço');
  perform assert_eq(outcome_as(ger_a, $q$update tenant_members set role = 'owner' where profile_id = '20000000-0000-4000-8000-000000000001'$q$), 'sem efeito', 'gerente não vira dono');
  perform assert_eq(outcome_as(dono_a, $q$update tenant_members set active = false where profile_id = '10000000-0000-4000-8000-000000000001'$q$), 'recusou', 'último dono não se desativa');
end $$;
