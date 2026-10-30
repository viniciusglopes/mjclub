-- MJCLUB F2 — clientes do clube, produtos e vendas, por barbearia.
--
-- Cliente final NÃO tem login: é a barbearia quem cadastra (nome + telefone ou CPF).
-- Por isso `customers` é separado de `profiles`, que exige um auth.users por trás.

-- ---------------------------------------------------------------- clientes

create table customers (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references tenants (id) on delete cascade,
  full_name   text not null check (length (trim (full_name)) >= 2),
  -- Só dígitos.
  phone       text check (phone ~ '^[0-9]{10,13}$'),
  cpf         text check (cpf ~ '^[0-9]{11}$'),
  notes       text,
  active      boolean not null default true,
  created_by  uuid references profiles (id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now(),
  constraint customers_phone_ou_cpf check (phone is not null or cpf is not null)
);

create index customers_tenant_idx on customers (tenant_id, full_name);
create index customers_created_by_idx on customers (created_by);
create unique index customers_tenant_phone_key on customers (tenant_id, phone) where phone is not null;
create unique index customers_tenant_cpf_key on customers (tenant_id, cpf) where cpf is not null;

create table customer_memberships (
  id                  uuid primary key default gen_random_uuid(),
  tenant_id           uuid not null references tenants (id) on delete cascade,
  customer_id         uuid not null references customers (id) on delete cascade,
  plan_id             uuid not null references plans (id) on delete restrict,
  member_code         text not null unique,
  status              membership_status not null default 'active',
  started_at          timestamptz not null default now(),
  current_period_end  timestamptz,
  canceled_at         timestamptz
);

create index customer_memberships_tenant_idx on customer_memberships (tenant_id);
create index customer_memberships_customer_idx on customer_memberships (customer_id);
create index customer_memberships_plan_idx on customer_memberships (plan_id);
create unique index customer_memberships_one_active
  on customer_memberships (customer_id) where status = 'active';

create trigger f2_same_tenant before insert or update on customer_memberships
  for each row execute function private.assert_same_tenant ('customers', 'customer_id', 'plans', 'plan_id');

-- ---------------------------------------------------------------- produtos

create table products (
  id           uuid primary key default gen_random_uuid(),
  tenant_id    uuid not null references tenants (id) on delete cascade,
  name         text not null check (length (trim (name)) >= 2),
  description  text,
  price_cents  int not null check (price_cents >= 0),
  -- Nulo = não controla estoque.
  stock_qty    int check (stock_qty >= 0),
  active       boolean not null default true,
  created_at   timestamptz not null default now()
);

create index products_tenant_idx on products (tenant_id, name);

-- ---------------------------------------------------------------- vendas

create table sales (
  id              uuid primary key default gen_random_uuid(),
  tenant_id       uuid not null references tenants (id) on delete cascade,
  staff_id        uuid references staff (id) on delete set null,
  customer_id     uuid references customers (id) on delete set null,
  payment_method  text not null check (payment_method in ('dinheiro', 'pix', 'debito', 'credito')),
  total_cents     int not null check (total_cents >= 0),
  status          text not null default 'completed' check (status in ('completed', 'canceled')),
  -- Gerado na abertura do formulário: duplo clique não vira duas vendas.
  request_id      uuid not null,
  created_by      uuid references profiles (id) on delete set null,
  created_at      timestamptz not null default now(),
  canceled_at     timestamptz,
  canceled_by     uuid references profiles (id) on delete set null,
  unique (tenant_id, request_id)
);

create index sales_tenant_day_idx on sales (tenant_id, created_at desc);
create index sales_staff_idx on sales (staff_id);
create index sales_customer_idx on sales (customer_id);
create index sales_created_by_idx on sales (created_by);
create index sales_canceled_by_idx on sales (canceled_by);

create table sale_items (
  id                uuid primary key default gen_random_uuid(),
  tenant_id         uuid not null references tenants (id) on delete cascade,
  sale_id           uuid not null references sales (id) on delete cascade,
  product_id        uuid not null references products (id) on delete restrict,
  -- Congelados na venda: a tabela de preços muda, o histórico não.
  product_name      text not null,
  unit_price_cents  int not null check (unit_price_cents >= 0),
  qty               int not null check (qty > 0)
);

create index sale_items_sale_idx on sale_items (sale_id);
create index sale_items_product_idx on sale_items (product_id);
create index sale_items_tenant_idx on sale_items (tenant_id);

-- ---------------------------------------------------------------- RLS

alter table customers            enable row level security;
alter table customer_memberships enable row level security;
alter table products             enable row level security;
alter table sales                enable row level security;
alter table sale_items           enable row level security;

-- O Supabase concede tudo a anon por padrão. Nada disto é público; a RLS já
-- barraria, e isto é a segunda tranca.
revoke all on customers, customer_memberships, products, sales, sale_items from anon;

-- Dono e gerente; barbeiro só pela visão mascarada abaixo. Sem policy de delete:
-- cliente e produto se desativam, venda se cancela.
create policy customers_select on customers for select to authenticated using (private.can_manage (tenant_id));
create policy customers_insert on customers for insert to authenticated with check (private.can_manage (tenant_id));
create policy customers_update on customers for update to authenticated
  using (private.can_manage (tenant_id)) with check (private.can_manage (tenant_id));

create policy customer_memberships_select on customer_memberships for select to authenticated using (private.can_manage (tenant_id));
create policy customer_memberships_insert on customer_memberships for insert to authenticated with check (private.can_manage (tenant_id));
create policy customer_memberships_update on customer_memberships for update to authenticated
  using (private.can_manage (tenant_id)) with check (private.can_manage (tenant_id));

create policy products_select on products for select to authenticated using (private.is_tenant_member (tenant_id));
create policy products_insert on products for insert to authenticated with check (private.can_manage (tenant_id));
create policy products_update on products for update to authenticated
  using (private.can_manage (tenant_id)) with check (private.can_manage (tenant_id));

-- Vendas só leem por aqui; gravar é pelas funções abaixo, que travam estoque e preço.
create policy sales_select on sales for select to authenticated
  using (private.can_manage (tenant_id) or (private.is_barber_only (tenant_id) and private.is_own_staff (staff_id)));

create policy sale_items_select on sale_items for select to authenticated
  using (exists (select 1 from sales s where s.id = sale_id));

revoke insert, update, delete on sales, sale_items from authenticated;

-- ---------------------------------------------------------------- visão mascarada

create or replace function private.mask_phone (v text)
returns text language sql immutable as $$
  select case when v is null then null else repeat ('*', greatest (length (v) - 4, 0)) || right (v, 4) end;
$$;

create or replace function private.mask_cpf (v text)
returns text language sql immutable as $$
  select case when v is null then null else '***.***.**' || substr (v, 9, 1) || '-' || right (v, 2) end;
$$;

-- Roda com os privilégios do dono da visão (ignora a RLS das tabelas de base), e por
-- isso filtra a barbearia aqui. Telefone e CPF completos nem saem do banco.
create view customers_masked as
  select c.id, c.tenant_id, c.full_name,
         private.mask_phone (c.phone) as phone_masked,
         private.mask_cpf (c.cpf) as cpf_masked,
         c.active,
         m.status as club_status,
         p.name as plan_name,
         m.current_period_end
  from customers c
  left join customer_memberships m on m.customer_id = c.id and m.status = 'active'
  left join plans p on p.id = m.plan_id
  where private.is_tenant_member (c.tenant_id);

revoke all on customers_masked from public, anon;
grant select on customers_masked to authenticated;

-- ---------------------------------------------------------------- funções de venda

-- security definer: barbeiro não atualiza `products`, mas a venda baixa o estoque.
-- Preço e nome vêm do banco; do cliente só `product_id` e `qty`.
create or replace function public.register_sale (
  p_tenant uuid,
  p_staff uuid,
  p_customer uuid,
  p_payment text,
  p_items jsonb,
  p_request uuid
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_role staff_role := private.member_role (p_tenant);
  v_sale uuid;
  v_total int := 0;
  v_item record;
  v_product products%rowtype;
begin
  if v_role is null then
    raise exception 'Sem permissão nesta barbearia.' using errcode = '42501';
  end if;

  if v_role = 'barber' then
    if p_staff is null or not private.is_own_staff (p_staff) then
      raise exception 'Barbeiro só registra venda em nome próprio.' using errcode = '42501';
    end if;
  end if;

  if p_staff is not null and not exists (select 1 from staff where id = p_staff and tenant_id = p_tenant) then
    raise exception 'staff_id pertence a outra barbearia.' using errcode = '23503';
  end if;
  if p_customer is not null and not exists (select 1 from customers where id = p_customer and tenant_id = p_tenant) then
    raise exception 'customer_id pertence a outra barbearia.' using errcode = '23503';
  end if;
  if p_items is null or jsonb_typeof (p_items) <> 'array' or jsonb_array_length (p_items) = 0 then
    raise exception 'Venda sem itens.' using errcode = '22023';
  end if;

  select id into v_sale from sales where tenant_id = p_tenant and request_id = p_request;
  if v_sale is not null then
    return v_sale; -- reenvio do mesmo formulário
  end if;

  insert into sales (tenant_id, staff_id, customer_id, payment_method, total_cents, request_id, created_by)
  values (p_tenant, p_staff, p_customer, p_payment, 0, p_request, auth.uid())
  returning id into v_sale;

  -- Agrupa repetidos e ordena: duas vendas simultâneas travam produtos na mesma
  -- ordem e não entram em deadlock.
  for v_item in
    select (r ->> 'product_id')::uuid as product_id, sum ((r ->> 'qty')::int)::int as qty
    from jsonb_array_elements (p_items) r
    group by 1
    order by 1
  loop
    if v_item.qty <= 0 then
      raise exception 'Quantidade inválida.' using errcode = '22023';
    end if;

    select * into v_product from products
    where id = v_item.product_id and tenant_id = p_tenant and active
    for update;

    if not found then
      raise exception 'Produto indisponível nesta barbearia.' using errcode = '23503';
    end if;
    if v_product.stock_qty is not null and v_product.stock_qty < v_item.qty then
      raise exception 'Estoque insuficiente de %.', v_product.name using errcode = 'P0001';
    end if;

    update products set stock_qty = stock_qty - v_item.qty
    where id = v_product.id and stock_qty is not null;

    insert into sale_items (tenant_id, sale_id, product_id, product_name, unit_price_cents, qty)
    values (p_tenant, v_sale, v_product.id, v_product.name, v_product.price_cents, v_item.qty);

    v_total := v_total + v_product.price_cents * v_item.qty;
  end loop;

  update sales set total_cents = v_total where id = v_sale;
  return v_sale;
end $$;

create or replace function public.cancel_sale (p_sale uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_sale sales%rowtype;
begin
  select * into v_sale from sales where id = p_sale for update;

  if not found or not private.can_manage (v_sale.tenant_id) then
    raise exception 'Sem permissão para cancelar esta venda.' using errcode = '42501';
  end if;
  if v_sale.status = 'canceled' then
    return;
  end if;

  update products p set stock_qty = p.stock_qty + i.qty
  from (select product_id, sum (qty)::int as qty from sale_items where sale_id = p_sale group by 1) i
  where p.id = i.product_id and p.stock_qty is not null;

  update sales set status = 'canceled', canceled_at = now(), canceled_by = auth.uid() where id = p_sale;
end $$;

revoke all on function public.register_sale (uuid, uuid, uuid, text, jsonb, uuid) from public, anon;
revoke all on function public.cancel_sale (uuid) from public, anon;
grant execute on function public.register_sale (uuid, uuid, uuid, text, jsonb, uuid) to authenticated;
grant execute on function public.cancel_sale (uuid) to authenticated;
