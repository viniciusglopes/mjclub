-- MJCLUB F2 — fotos da barbearia.

create table tenant_photos (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references tenants (id) on delete cascade,
  -- Caminho no bucket `tenant-photos`: `<tenant_id>/<uuid>.<ext>`.
  path        text not null,
  url         text not null,
  sort_order  int not null default 0,
  -- Remover na tela só desativa: o arquivo e a linha ficam.
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

create index tenant_photos_tenant_idx on tenant_photos (tenant_id, sort_order) where active;

alter table tenant_photos enable row level security;

revoke all on tenant_photos from anon;
grant select on tenant_photos to anon;

create policy tenant_photos_public_read on tenant_photos for select using (active);
create policy tenant_photos_manage on tenant_photos for all to authenticated
  using (private.can_manage (tenant_id)) with check (private.can_manage (tenant_id));

-- Texto vindo do nome do arquivo: formato inválido é "não", nunca erro de cast.
create or replace function private.can_manage_folder (folder text)
returns boolean language plpgsql stable security definer set search_path = public as $$
begin
  if folder !~ '^[0-9a-fA-F-]{36}$' then
    return false;
  end if;
  return private.can_manage (folder::uuid);
end $$;

-- O schema `storage` existe no Supabase, não num Postgres cru (ver supabase/tests).
do $$
begin
  if to_regclass ('storage.buckets') is null or to_regclass ('storage.objects') is null then
    raise notice 'storage ausente: bucket tenant-photos não criado';
    return;
  end if;

  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('tenant-photos', 'tenant-photos', true, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
  on conflict (id) do nothing;

  create policy f2_tenant_photos_upload on storage.objects for insert to authenticated
    with check (
      bucket_id = 'tenant-photos'
      and private.can_manage_folder ((storage.foldername (name))[1])
    );
end $$;
