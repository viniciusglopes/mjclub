-- MJCLUB — custos da barbearia: taxas, comissões, despesas, mensalidades recebidas e
-- forma de pagamento do atendimento. Tudo aditivo: nenhuma tabela existente muda.
--
-- Só dono e gerente leem. Taxa e comissão ficam CONGELADAS no momento do registro;
-- por isso as tabelas que as guardam só são gravadas pelas funções daqui.

-- ---------------------------------------------------------------- regras

create table finance_settings (
  tenant_id          uuid primary key references tenants (id) on delete cascade,
  fee_dinheiro       numeric(5,2) not null default 0 check (fee_dinheiro between 0 and 100),
  fee_pix            numeric(5,2) not null default 0 check (fee_pix between 0 and 100),
  fee_debito         numeric(5,2) not null default 0 check (fee_debito between 0 and 100),
  fee_credito        numeric(5,2) not null default 0 check (fee_credito between 0 and 100),
  -- Desconta a taxa da maquininha antes de calcular a comissão.
  commission_on_net  boolean not null default true,
  work_days          int not null default 26 check (work_days between 1 and 31),
  updated_at         timestamptz not null default now()
);

-- Separada de `staff`, que toda a equipe (e o site) lê.
create table staff_commissions (
  staff_id     uuid primary key references staff (id) on delete cascade,
  tenant_id    uuid not null references tenants (id) on delete cascade,
  service_pct  numeric(5,2) not null default 0 check (service_pct between 0 and 100),
  updated_at   timestamptz not null default now()
);

create index staff_commissions_tenant_idx on staff_commissions (tenant_id);

create trigger custos_same_tenant before insert or update on staff_commissions
  for each row execute function private.assert_same_tenant ('staff', 'staff_id');

-- ---------------------------------------------------------------- despesas

create table recurring_expenses (
  id            uuid primary key default gen_random_uuid(),
  tenant_id     uuid not null references tenants (id) on delete cascade,
  name          text not null check (length (trim (name)) >= 2),
  category      text not null check (length (trim (category)) >= 2),
  amount_cents  int not null check (amount_cents > 0),
  due_day       int not null check (due_day between 1 and 31),
  active        boolean not null default true,
  created_at    timestamptz not null default now()
);

create index recurring_expenses_tenant_idx on recurring_expenses (tenant_id, name);

create table expenses (
  id              uuid primary key default gen_random_uuid(),
  tenant_id       uuid not null references tenants (id) on delete cascade,
  recurring_id    uuid references recurring_expenses (id) on delete restrict,
  spent_on        date not null,
  ref_month       date not null generated always as (date_trunc ('month', spent_on::timestamp)::date) stored,
  category        text not null check (length (trim (category)) >= 2),
  description     text not null check (length (trim (description)) >= 2),
  amount_cents    int not null check (amount_cents > 0),
  payment_method  text not null check (payment_method in ('dinheiro', 'pix', 'debito', 'credito')),
  created_by      uuid references profiles (id) on delete set null default auth.uid(),
  created_at      timestamptz not null default now(),
  canceled_at     timestamptz,
  canceled_by     uuid references profiles (id) on delete set null
);

create index expenses_tenant_month_idx on expenses (tenant_id, ref_month);
create index expenses_created_by_idx on expenses (created_by);
create index expenses_canceled_by_idx on expenses (canceled_by);
-- A mesma conta fixa não é paga duas vezes no mesmo mês.
create unique index expenses_recurring_month_key
  on expenses (recurring_id, ref_month) where recurring_id is not null and canceled_at is null;

create trigger custos_same_tenant before insert or update on expenses
  for each row execute function private.assert_same_tenant ('recurring_expenses', 'recurring_id');

-- ---------------------------------------------------------------- mensalidades

create table membership_payments (
  id                      uuid primary key default gen_random_uuid(),
  tenant_id               uuid not null references tenants (id) on delete cascade,
  customer_membership_id  uuid not null references customer_memberships (id) on delete restrict,
  staff_id                uuid references staff (id) on delete set null,
  ref_month               date not null check (extract (day from ref_month) = 1),
  paid_on                 date not null,
  payment_method          text not null check (payment_method in ('dinheiro', 'pix', 'debito', 'credito')),
  amount_cents            int not null check (amount_cents > 0),
  fee_cents               int not null check (fee_cents >= 0),
  commission_cents        int not null check (commission_cents >= 0),
  created_by              uuid references profiles (id) on delete set null,
  created_at              timestamptz not null default now(),
  canceled_at             timestamptz,
  canceled_by             uuid references profiles (id) on delete set null
);

create index membership_payments_tenant_month_idx on membership_payments (tenant_id, ref_month);
create index membership_payments_staff_idx on membership_payments (staff_id);
create index membership_payments_created_by_idx on membership_payments (created_by);
create index membership_payments_canceled_by_idx on membership_payments (canceled_by);
create unique index membership_payments_one_per_month
  on membership_payments (customer_membership_id, ref_month) where canceled_at is null;

create trigger custos_same_tenant before insert or update on membership_payments
  for each row execute function private.assert_same_tenant (
    'customer_memberships', 'customer_membership_id', 'staff', 'staff_id');

-- ---------------------------------------------------------------- atendimentos

-- Fora de `appointments` de propósito: lá o barbeiro e o cliente leem.
create table appointment_costs (
  appointment_id    uuid primary key references appointments (id) on delete cascade,
  tenant_id         uuid not null references tenants (id) on delete cascade,
  -- 'plano' = já pago na mensalidade: nada cobrado, sem taxa e sem outra comissão.
  payment_method    text not null check (payment_method in ('dinheiro', 'pix', 'debito', 'credito', 'plano')),
  charged_cents     int not null check (charged_cents >= 0),
  fee_cents         int not null check (fee_cents >= 0),
  commission_cents  int not null check (commission_cents >= 0),
  created_by        uuid references profiles (id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  check (payment_method <> 'plano' or (charged_cents = 0 and fee_cents = 0 and commission_cents = 0))
);

create index appointment_costs_tenant_idx on appointment_costs (tenant_id);
create index appointment_costs_created_by_idx on appointment_costs (created_by);

create trigger custos_same_tenant before insert or update on appointment_costs
  for each row execute function private.assert_same_tenant ('appointments', 'appointment_id');

-- ---------------------------------------------------------------- RLS e permissões

alter table finance_settings    enable row level security;
alter table staff_commissions   enable row level security;
alter table recurring_expenses  enable row level security;
alter table expenses            enable row level security;
alter table membership_payments enable row level security;
alter table appointment_costs   enable row level security;

revoke all on finance_settings, staff_commissions, recurring_expenses, expenses,
              membership_payments, appointment_costs from public, anon, authenticated;

grant select on finance_settings, staff_commissions, recurring_expenses, expenses,
                membership_payments, appointment_costs to authenticated;
grant insert, update on recurring_expenses to authenticated;
grant insert on expenses to authenticated;

create policy finance_settings_select on finance_settings for select to authenticated
  using (private.can_manage (tenant_id));
create policy staff_commissions_select on staff_commissions for select to authenticated
  using (private.can_manage (tenant_id));
create policy membership_payments_select on membership_payments for select to authenticated
  using (private.can_manage (tenant_id));
create policy appointment_costs_select on appointment_costs for select to authenticated
  using (private.can_manage (tenant_id));

create policy recurring_expenses_select on recurring_expenses for select to authenticated
  using (private.can_manage (tenant_id));
create policy recurring_expenses_insert on recurring_expenses for insert to authenticated
  with check (private.can_manage (tenant_id));
create policy recurring_expenses_update on recurring_expenses for update to authenticated
  using (private.can_manage (tenant_id)) with check (private.can_manage (tenant_id));

create policy expenses_select on expenses for select to authenticated
  using (private.can_manage (tenant_id));
-- Nasce valendo: cancelar é pela função, que registra quem cancelou.
create policy expenses_insert on expenses for insert to authenticated
  with check (private.can_manage (tenant_id) and canceled_at is null and created_by = (select auth.uid()));

-- ---------------------------------------------------------------- cálculo

create or replace function private.payment_fee (p_tenant uuid, p_method text, p_amount int)
returns int language sql stable security definer set search_path = public as $$
  select coalesce ((
    select round (p_amount * case p_method
      when 'dinheiro' then f.fee_dinheiro
      when 'pix' then f.fee_pix
      when 'debito' then f.fee_debito
      when 'credito' then f.fee_credito
      else 0 end / 100)::int
    from finance_settings f where f.tenant_id = p_tenant), 0);
$$;

create or replace function private.service_commission (p_tenant uuid, p_staff uuid, p_amount int, p_fee int)
returns int language sql stable security definer set search_path = public as $$
  select coalesce ((
    select round (
      (p_amount - case when coalesce (f.commission_on_net, true) then p_fee else 0 end) * c.service_pct / 100)::int
    from staff_commissions c
    left join finance_settings f on f.tenant_id = c.tenant_id
    where c.staff_id = p_staff and c.tenant_id = p_tenant), 0);
$$;

revoke all on function private.payment_fee (uuid, text, int) from public, anon, authenticated;
revoke all on function private.service_commission (uuid, uuid, int, int) from public, anon, authenticated;

-- ---------------------------------------------------------------- concluir atendimento

-- Barbeiro conclui só o próprio e não troca uma forma já registrada; dono e gerente
-- corrigem. Repetir o mesmo pedido não muda nada, nem o que já estava congelado.
create or replace function public.complete_appointment (p_appointment uuid, p_payment text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_appt appointments%rowtype;
  v_role staff_role;
  v_old text;
  v_charged int;
  v_fee int;
  v_commission int;
begin
  select * into v_appt from appointments where id = p_appointment for update;
  v_role := private.member_role (v_appt.tenant_id);
  if v_appt.id is null or v_role is null
     or (v_role = 'barber' and not private.is_own_staff (v_appt.staff_id))
  then
    raise exception 'Sem permissão para este atendimento.' using errcode = '42501';
  end if;
  if p_payment is null or p_payment not in ('dinheiro', 'pix', 'debito', 'credito', 'plano') then
    raise exception 'Forma de pagamento inválida.' using errcode = '22023';
  end if;
  if v_appt.status in ('canceled', 'no_show') then
    raise exception 'Este atendimento foi cancelado ou o cliente não veio.' using errcode = 'P0001';
  end if;

  select payment_method into v_old from appointment_costs where appointment_id = v_appt.id;

  if v_old is distinct from p_payment then
    if v_old is not null and v_role = 'barber' and v_appt.status = 'completed' then
      raise exception 'Só dono ou gerente corrige a forma de pagamento.' using errcode = '42501';
    end if;

    v_charged := case when p_payment = 'plano' then 0 else v_appt.price_cents end;
    v_fee := private.payment_fee (v_appt.tenant_id, p_payment, v_charged);
    v_commission := private.service_commission (v_appt.tenant_id, v_appt.staff_id, v_charged, v_fee);

    insert into appointment_costs
      (appointment_id, tenant_id, payment_method, charged_cents, fee_cents, commission_cents, created_by)
    values (v_appt.id, v_appt.tenant_id, p_payment, v_charged, v_fee, v_commission, auth.uid())
    on conflict (appointment_id) do update set
      payment_method = excluded.payment_method,
      charged_cents = excluded.charged_cents,
      fee_cents = excluded.fee_cents,
      commission_cents = excluded.commission_cents,
      updated_at = now();
  end if;

  if v_appt.status <> 'completed' then
    update appointments set status = 'completed' where id = v_appt.id;
  end if;
end $$;

-- ---------------------------------------------------------------- mensalidade

create or replace function public.receive_membership_payment (
  p_membership uuid,
  p_month date,
  p_amount int,
  p_payment text,
  p_paid_on date,
  p_staff uuid
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_tenant uuid;
  v_fee int;
  v_id uuid;
begin
  select tenant_id into v_tenant from customer_memberships where id = p_membership;
  if v_tenant is null or not private.can_manage (v_tenant) then
    raise exception 'Sem permissão para esta mensalidade.' using errcode = '42501';
  end if;

  v_fee := private.payment_fee (v_tenant, p_payment, p_amount);
  insert into membership_payments
    (tenant_id, customer_membership_id, staff_id, ref_month, paid_on, payment_method,
     amount_cents, fee_cents, commission_cents, created_by)
  values (v_tenant, p_membership, p_staff, date_trunc ('month', p_month::timestamp)::date, p_paid_on, p_payment,
     p_amount, v_fee, private.service_commission (v_tenant, p_staff, p_amount, v_fee), auth.uid())
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.cancel_membership_payment (p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_tenant uuid;
begin
  select tenant_id into v_tenant from membership_payments where id = p_id;
  if v_tenant is null or not private.can_manage (v_tenant) then
    raise exception 'Sem permissão para esta mensalidade.' using errcode = '42501';
  end if;
  update membership_payments set canceled_at = now(), canceled_by = auth.uid()
  where id = p_id and canceled_at is null;
end $$;

create or replace function public.cancel_expense (p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_tenant uuid;
begin
  select tenant_id into v_tenant from expenses where id = p_id;
  if v_tenant is null or not private.can_manage (v_tenant) then
    raise exception 'Sem permissão para esta despesa.' using errcode = '42501';
  end if;
  update expenses set canceled_at = now(), canceled_by = auth.uid()
  where id = p_id and canceled_at is null;
end $$;

-- ---------------------------------------------------------------- salvar regras

-- Salva taxas e comissões e refaz SÓ o mês corrente (Brasília). Meses anteriores
-- ficam como estavam.
create or replace function public.save_finance_settings (
  p_tenant uuid,
  p_dinheiro numeric,
  p_pix numeric,
  p_debito numeric,
  p_credito numeric,
  p_on_net boolean,
  p_work_days int,
  p_commissions jsonb
)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_month date := date_trunc ('month', timezone ('America/Sao_Paulo', now()))::date;
  v_from timestamptz := v_month::timestamp at time zone 'America/Sao_Paulo';
  v_to timestamptz := (v_month + interval '1 month')::timestamp at time zone 'America/Sao_Paulo';
begin
  if not private.can_manage (p_tenant) then
    raise exception 'Sem permissão para alterar as regras.' using errcode = '42501';
  end if;

  insert into finance_settings
    (tenant_id, fee_dinheiro, fee_pix, fee_debito, fee_credito, commission_on_net, work_days)
  values (p_tenant, p_dinheiro, p_pix, p_debito, p_credito, p_on_net, p_work_days)
  on conflict (tenant_id) do update set
    fee_dinheiro = excluded.fee_dinheiro,
    fee_pix = excluded.fee_pix,
    fee_debito = excluded.fee_debito,
    fee_credito = excluded.fee_credito,
    commission_on_net = excluded.commission_on_net,
    work_days = excluded.work_days,
    updated_at = now();

  -- Profissional de outra barbearia é barrado por custos_same_tenant.
  insert into staff_commissions (staff_id, tenant_id, service_pct)
  select (r ->> 'staff_id')::uuid, p_tenant, (r ->> 'pct')::numeric
  from jsonb_array_elements (coalesce (p_commissions, '[]'::jsonb)) r
  on conflict (staff_id) do update set
    tenant_id = excluded.tenant_id, service_pct = excluded.service_pct, updated_at = now();

  update appointment_costs k set
    fee_cents = n.fee,
    commission_cents = private.service_commission (p_tenant, n.staff_id, k.charged_cents, n.fee),
    updated_at = now()
  from (
    select a.id, a.staff_id, private.payment_fee (p_tenant, c.payment_method, c.charged_cents) as fee
    from appointments a join appointment_costs c on c.appointment_id = a.id
    where a.tenant_id = p_tenant and a.starts_at >= v_from and a.starts_at < v_to
      and c.payment_method <> 'plano'
  ) n
  where k.appointment_id = n.id;

  update membership_payments m set
    fee_cents = n.fee,
    commission_cents = private.service_commission (p_tenant, n.staff_id, n.amount_cents, n.fee)
  from (
    select id, staff_id, amount_cents, private.payment_fee (p_tenant, payment_method, amount_cents) as fee
    from membership_payments
    where tenant_id = p_tenant and canceled_at is null and ref_month = v_month
  ) n
  where m.id = n.id;
end $$;

revoke all on function public.complete_appointment (uuid, text) from public, anon;
revoke all on function public.receive_membership_payment (uuid, date, int, text, date, uuid) from public, anon;
revoke all on function public.cancel_membership_payment (uuid) from public, anon;
revoke all on function public.cancel_expense (uuid) from public, anon;
revoke all on function public.save_finance_settings (uuid, numeric, numeric, numeric, numeric, boolean, int, jsonb) from public, anon;
grant execute on function public.complete_appointment (uuid, text) to authenticated;
grant execute on function public.receive_membership_payment (uuid, date, int, text, date, uuid) to authenticated;
grant execute on function public.cancel_membership_payment (uuid) to authenticated;
grant execute on function public.cancel_expense (uuid) to authenticated;
grant execute on function public.save_finance_settings (uuid, numeric, numeric, numeric, numeric, boolean, int, jsonb) to authenticated;
