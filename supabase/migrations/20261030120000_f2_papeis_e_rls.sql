-- MJCLUB F2 — papéis da equipe valendo no banco.
--
-- Até aqui as policies diziam "é da equipe, pode tudo", e ninguém sentia porque
-- o app usa service role. Com a sessão do usuário nas consultas do painel a RLS
-- passa a ser a barreira real. Tudo aqui é aditivo:
--   * coluna nova com default que mantém o comportamento (`active = true`);
--   * policies RESTRICTIVE, que só estreitam as existentes (nenhuma é apagada);
--   * o site público usa service role e não é afetado por RLS.

-- ---------------------------------------------------------------- equipe ativa

-- Desativar em vez de apagar: é também a base do "usuário ativo" da cobrança (F4).
alter table tenant_members add column if not exists active boolean not null default true;

create or replace function private.is_tenant_member (t uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from tenant_members tm
    where tm.tenant_id = t and tm.profile_id = auth.uid() and tm.active
  );
$$;

create or replace function private.member_role (t uuid)
returns staff_role language sql stable security definer set search_path = public as $$
  select tm.role from tenant_members tm
  where tm.tenant_id = t and tm.profile_id = auth.uid() and tm.active;
$$;

create or replace function private.is_barber_only (t uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(private.member_role (t) = 'barber', false);
$$;

create or replace function private.can_manage (t uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(private.member_role (t) in ('owner', 'manager'), false);
$$;

create or replace function private.is_owner (t uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(private.member_role (t) = 'owner', false);
$$;

/** O profissional da agenda é o próprio usuário logado? */
create or replace function private.is_own_staff (s uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from staff where id = s and profile_id = auth.uid());
$$;

/** Dono/gerente de uma barbearia em que o perfil trabalha ou é membro do clube. */
create or replace function private.can_read_profile (p uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from tenant_members me
    where me.profile_id = auth.uid() and me.active and me.role in ('owner', 'manager')
      and (
        exists (select 1 from tenant_members t where t.tenant_id = me.tenant_id and t.profile_id = p)
        or exists (select 1 from memberships m where m.tenant_id = me.tenant_id and m.profile_id = p)
      )
  );
$$;

-- ---------------------------------------------------------------- barbeiro: agenda

-- Só os atendimentos dele; o `customer_profile_id` preserva o barbeiro que também
-- é cliente de um colega.
create policy f2_appointments_barber on appointments as restrictive for all to authenticated
  using (
    not private.is_barber_only (tenant_id)
    or private.is_own_staff (staff_id)
    or customer_profile_id = (select auth.uid())
  )
  with check (
    not private.is_barber_only (tenant_id)
    or private.is_own_staff (staff_id)
    or customer_profile_id = (select auth.uid())
  );

create policy f2_appointments_no_delete_barber on appointments as restrictive for delete to authenticated
  using (not private.is_barber_only (tenant_id));

-- O barbeiro marca atendido/faltou, mas não reprecifica nem passa para um colega.
create or replace function private.guard_barber_appointment ()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if private.is_barber_only (new.tenant_id)
     and (to_jsonb (new) - 'status' - 'notes') is distinct from (to_jsonb (old) - 'status' - 'notes')
  then
    raise exception 'Barbeiro só altera o status do atendimento.' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger f2_guard_barber_appointment before update on appointments
  for each row execute function private.guard_barber_appointment ();

-- ---------------------------------------------------------------- barbeiro: só leitura

do $$
declare
  tbl text;
  cmd text;
begin
  foreach tbl in array array['staff', 'services', 'work_schedules', 'schedule_exceptions', 'plans', 'partners'] loop
    foreach cmd in array array['insert', 'update', 'delete'] loop
      execute format(
        'create policy %I on %I as restrictive for %s to authenticated %s (not private.is_barber_only (tenant_id))',
        'f2_' || tbl || '_' || cmd || '_barber', tbl, cmd,
        case cmd when 'insert' then 'with check' else 'using' end
      );
    end loop;
  end loop;

  foreach cmd in array array['insert', 'update', 'delete'] loop
    execute format(
      'create policy %I on staff_services as restrictive for %s to authenticated %s (
         not exists (select 1 from staff s where s.id = staff_id and private.is_barber_only (s.tenant_id)))',
      'f2_staff_services_' || cmd || '_barber', cmd,
      case cmd when 'insert' then 'with check' else 'using' end
    );
    -- Quem é usuário de parceiro continua administrando as próprias ofertas.
    execute format(
      'create policy %I on offers as restrictive for %s to authenticated %s (
         not private.is_barber_only (tenant_id) or private.is_partner_user (partner_id))',
      'f2_offers_' || cmd || '_barber', cmd,
      case cmd when 'insert' then 'with check' else 'using' end
    );
  end loop;
end $$;

create policy f2_tenants_update_barber on tenants as restrictive for update to authenticated
  using (not private.is_barber_only (id));

-- Assinaturas e resgates de terceiros não são da conta do barbeiro.
create policy f2_memberships_barber on memberships as restrictive for all to authenticated
  using (not private.is_barber_only (tenant_id) or profile_id = (select auth.uid()))
  with check (not private.is_barber_only (tenant_id) or profile_id = (select auth.uid()));

create policy f2_redemptions_barber on redemptions as restrictive for all to authenticated
  using (
    not private.is_barber_only (tenant_id)
    or exists (select 1 from memberships m where m.id = membership_id and m.profile_id = (select auth.uid()))
    or exists (select 1 from offers o where o.id = offer_id and private.is_partner_user (o.partner_id))
  )
  with check (
    not private.is_barber_only (tenant_id)
    or exists (select 1 from memberships m where m.id = membership_id and m.profile_id = (select auth.uid()))
    or exists (select 1 from offers o where o.id = offer_id and private.is_partner_user (o.partner_id))
  );

-- Telefone e e-mail de colegas e de membros: só dono e gerente.
create policy f2_profiles_read on profiles as restrictive for select to authenticated
  using (id = (select auth.uid()) or private.can_read_profile (id));

-- ---------------------------------------------------------------- dados da barbearia

-- `slug` e `active` decidem o endereço e se o site abre: ficam fora do painel.
revoke update on tenants from anon, authenticated;
grant update (name, tagline, whatsapp, address, brand_primary) on tenants to authenticated;

-- A cor vai para o CSS; `not valid` não reavalia o que já existe.
alter table tenants add constraint tenants_brand_primary_hex
  check (brand_primary ~ '^#[0-9a-fA-F]{6}$') not valid;

-- ---------------------------------------------------------------- logins da equipe

-- Só o dono concede e revoga acesso. Barbeiro enxerga só a própria linha.
create policy f2_tenant_members_read_barber on tenant_members as restrictive for select to authenticated
  using (not private.is_barber_only (tenant_id) or profile_id = (select auth.uid()));

create policy f2_tenant_members_insert on tenant_members for insert to authenticated
  with check (private.is_owner (tenant_id));
create policy f2_tenant_members_update on tenant_members for update to authenticated
  using (private.is_owner (tenant_id)) with check (private.is_owner (tenant_id));

-- A barbearia nunca fica sem dono ativo. A trava na linha do tenant serializa
-- dois donos rebaixando um ao outro ao mesmo tempo.
create or replace function private.guard_last_owner ()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.role = 'owner' and old.active
     and (tg_op = 'DELETE' or new.role <> 'owner' or not new.active)
  then
    perform 1 from tenants where id = old.tenant_id for update;
    if not exists (
      select 1 from tenant_members
      where tenant_id = old.tenant_id and role = 'owner' and active and profile_id <> old.profile_id
    ) then
      raise exception 'A barbearia precisa de ao menos um dono ativo.' using errcode = '23514';
    end if;
  end if;
  return coalesce(new, old);
end $$;

create trigger f2_guard_last_owner before update or delete on tenant_members
  for each row execute function private.guard_last_owner ();

-- ---------------------------------------------------------------- integridade entre barbearias

-- As FKs só olham o id: uma barbearia poderia apontar para o profissional de outra
-- e ocupar a agenda dele (a exclusão de horário é por staff_id). Vale também para
-- a service role: dado cruzado é sempre defeito.
-- Argumentos: pares (tabela referenciada, coluna), checados contra new.tenant_id.
create or replace function private.assert_same_tenant ()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  i int := 0;
  ref uuid;
  owner_tenant uuid;
begin
  while i < tg_nargs loop
    ref := (to_jsonb (new) ->> tg_argv[i + 1])::uuid;
    if ref is not null then
      execute format('select tenant_id from %I where id = $1', tg_argv[i]) into owner_tenant using ref;
      if owner_tenant is distinct from new.tenant_id then
        raise exception '% pertence a outra barbearia.', tg_argv[i + 1] using errcode = '23503';
      end if;
    end if;
    i := i + 2;
  end loop;
  return new;
end $$;

create trigger f2_same_tenant before insert or update on appointments
  for each row execute function private.assert_same_tenant ('staff', 'staff_id', 'services', 'service_id', 'memberships', 'membership_id');
create trigger f2_same_tenant before insert or update on work_schedules
  for each row execute function private.assert_same_tenant ('staff', 'staff_id');
create trigger f2_same_tenant before insert or update on schedule_exceptions
  for each row execute function private.assert_same_tenant ('staff', 'staff_id');
create trigger f2_same_tenant before insert or update on memberships
  for each row execute function private.assert_same_tenant ('plans', 'plan_id');
create trigger f2_same_tenant before insert or update on offers
  for each row execute function private.assert_same_tenant ('partners', 'partner_id');
create trigger f2_same_tenant before insert or update on redemptions
  for each row execute function private.assert_same_tenant ('offers', 'offer_id', 'memberships', 'membership_id');

create or replace function private.assert_staff_service_same_tenant ()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select tenant_id from staff where id = new.staff_id)
     is distinct from (select tenant_id from services where id = new.service_id)
  then
    raise exception 'Serviço e profissional são de barbearias diferentes.' using errcode = '23503';
  end if;
  return new;
end $$;

create trigger f2_same_tenant before insert or update on staff_services
  for each row execute function private.assert_staff_service_same_tenant ();

-- ---------------------------------------------------------------- grade semanal

-- Substitui a grade de um profissional de uma vez só. Roda com os privilégios de
-- quem chama: quem decide é a RLS de work_schedules.
create or replace function public.save_work_schedule (p_staff uuid, p_rows jsonb)
returns void language plpgsql set search_path = public as $$
declare
  v_tenant uuid;
begin
  select tenant_id into v_tenant from staff where id = p_staff;
  if v_tenant is null or not private.can_manage (v_tenant) then
    raise exception 'Sem permissão para alterar esta grade.' using errcode = '42501';
  end if;

  delete from work_schedules where staff_id = p_staff;

  insert into work_schedules (tenant_id, staff_id, weekday, start_time, end_time)
  select v_tenant, p_staff, (r ->> 'weekday')::int, (r ->> 'start')::time, (r ->> 'end')::time
  from jsonb_array_elements (p_rows) r;
end $$;

revoke all on function public.save_work_schedule (uuid, jsonb) from public, anon;
grant execute on function public.save_work_schedule (uuid, jsonb) to authenticated;
