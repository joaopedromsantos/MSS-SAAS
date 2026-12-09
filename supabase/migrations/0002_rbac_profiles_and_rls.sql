-- =====================================================================
-- Fase 11 — RBAC: profiles, trigger, RLS e Storage policies
-- =====================================================================
-- Defesa em profundidade: middleware/Server Actions cobrem o caminho
-- feliz; este arquivo garante que o banco bloqueia mesmo um caller
-- malicioso que vaze o anon key.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. ENUM role_type
-- ---------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_type where typname = 'role_type') then
    create type public.role_type as enum ('ADMIN', 'MANAGER', 'USER');
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 2. Tabela profiles (denormaliza email para evitar service_role na UI)
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  email      text,
  name       text,
  role       public.role_type not null default 'USER',
  created_at timestamptz       not null default now()
);

create index if not exists profiles_role_idx on public.profiles(role);

-- ---------------------------------------------------------------------
-- 3. Trigger: auto-criar profile quando user é criado em auth.users
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  insert into public.profiles (id, email, name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'name', new.email),
    'USER'
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- 4. Trigger: manter email/name sincronizado quando muda em auth.users
-- ---------------------------------------------------------------------
create or replace function public.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  update public.profiles
     set email = new.email
   where id = new.id
     and (email is distinct from new.email);
  return new;
end $$;

drop trigger if exists on_auth_user_updated on auth.users;
create trigger on_auth_user_updated
  after update of email on auth.users
  for each row execute function public.handle_user_email_change();

-- ---------------------------------------------------------------------
-- 5. Backfill: cria profile para usuários já existentes em auth.users
-- ---------------------------------------------------------------------
insert into public.profiles (id, email, name, role)
select
  u.id,
  u.email,
  coalesce(u.raw_user_meta_data->>'name', u.email),
  'USER'
from auth.users u
on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- 6. Helper: current_role() — security definer evita recursão de RLS
-- ---------------------------------------------------------------------
create or replace function public.current_role()
returns public.role_type
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

grant execute on function public.current_role() to authenticated;

-- ---------------------------------------------------------------------
-- 7. RLS — habilitar em todas as tabelas
-- ---------------------------------------------------------------------
alter table public.profiles            enable row level security;
alter table public.clients             enable row level security;
alter table public.weights             enable row level security;
alter table public.bag_types           enable row level security;
alter table public.inventory_movements enable row level security;
alter table public.orders              enable row level security;
alter table public.audit_logs          enable row level security;

-- ---------------------------------------------------------------------
-- 8. Policies — drop antes para idempotência
-- ---------------------------------------------------------------------

-- profiles: cada user lê o seu; ADMIN lê todos; só ADMIN edita.
drop policy if exists profiles_select_self_or_admin on public.profiles;
create policy profiles_select_self_or_admin on public.profiles
  for select
  to authenticated
  using (auth.uid() = id or public.current_role() = 'ADMIN');

drop policy if exists profiles_update_admin on public.profiles;
create policy profiles_update_admin on public.profiles
  for update
  to authenticated
  using (public.current_role() = 'ADMIN')
  with check (public.current_role() = 'ADMIN');

-- clients: SELECT a todos autenticados; mutação só ADMIN.
drop policy if exists clients_select on public.clients;
create policy clients_select on public.clients
  for select to authenticated using (true);

drop policy if exists clients_mutate on public.clients;
create policy clients_mutate on public.clients
  for all
  to authenticated
  using (public.current_role() = 'ADMIN')
  with check (public.current_role() = 'ADMIN');

-- weights: idem clients.
drop policy if exists weights_select on public.weights;
create policy weights_select on public.weights
  for select to authenticated using (true);

drop policy if exists weights_mutate on public.weights;
create policy weights_mutate on public.weights
  for all
  to authenticated
  using (public.current_role() = 'ADMIN')
  with check (public.current_role() = 'ADMIN');

-- bag_types: idem.
drop policy if exists bag_types_select on public.bag_types;
create policy bag_types_select on public.bag_types
  for select to authenticated using (true);

drop policy if exists bag_types_mutate on public.bag_types;
create policy bag_types_mutate on public.bag_types
  for all
  to authenticated
  using (public.current_role() = 'ADMIN')
  with check (public.current_role() = 'ADMIN');

-- inventory_movements: SELECT/mutação ADMIN+MANAGER.
drop policy if exists inv_select on public.inventory_movements;
create policy inv_select on public.inventory_movements
  for select
  to authenticated
  using (public.current_role() in ('ADMIN','MANAGER'));

drop policy if exists inv_mutate on public.inventory_movements;
create policy inv_mutate on public.inventory_movements
  for all
  to authenticated
  using (public.current_role() in ('ADMIN','MANAGER'))
  with check (public.current_role() in ('ADMIN','MANAGER'));

-- orders: SELECT autenticado; INSERT/DELETE ADMIN+MANAGER;
-- UPDATE liberado a todos os 3 roles (Server Action limita campos do USER).
drop policy if exists orders_select on public.orders;
create policy orders_select on public.orders
  for select to authenticated using (true);

drop policy if exists orders_insert on public.orders;
create policy orders_insert on public.orders
  for insert
  to authenticated
  with check (public.current_role() in ('ADMIN','MANAGER'));

drop policy if exists orders_delete on public.orders;
create policy orders_delete on public.orders
  for delete
  to authenticated
  using (public.current_role() in ('ADMIN','MANAGER'));

drop policy if exists orders_update on public.orders;
create policy orders_update on public.orders
  for update
  to authenticated
  using (public.current_role() in ('ADMIN','MANAGER','USER'))
  with check (public.current_role() in ('ADMIN','MANAGER','USER'));

-- audit_logs: SELECT só ADMIN; INSERT autenticado; UPDATE/DELETE NEGADO.
-- Imutabilidade: ausência de policy de UPDATE/DELETE = nada passa.
drop policy if exists audit_select on public.audit_logs;
create policy audit_select on public.audit_logs
  for select
  to authenticated
  using (public.current_role() = 'ADMIN');

drop policy if exists audit_insert on public.audit_logs;
create policy audit_insert on public.audit_logs
  for insert
  to authenticated
  with check (true);

-- ---------------------------------------------------------------------
-- 9. Storage — bucket anexos_pedidos
-- ---------------------------------------------------------------------
-- Garante que o bucket existe (idempotente).
insert into storage.buckets (id, name, public)
values ('anexos_pedidos', 'anexos_pedidos', false)
on conflict (id) do nothing;

drop policy if exists "storage_anexos_select" on storage.objects;
create policy "storage_anexos_select" on storage.objects
  for select
  to authenticated
  using (bucket_id = 'anexos_pedidos');

drop policy if exists "storage_anexos_insert" on storage.objects;
create policy "storage_anexos_insert" on storage.objects
  for insert
  to authenticated
  with check (bucket_id = 'anexos_pedidos');

drop policy if exists "storage_anexos_update" on storage.objects;
create policy "storage_anexos_update" on storage.objects
  for update
  to authenticated
  using (bucket_id = 'anexos_pedidos')
  with check (bucket_id = 'anexos_pedidos');

drop policy if exists "storage_anexos_delete" on storage.objects;
create policy "storage_anexos_delete" on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'anexos_pedidos'
    and public.current_role() in ('ADMIN','MANAGER')
  );

-- ---------------------------------------------------------------------
-- 10. Bootstrap do primeiro ADMIN (idempotente, só promove se já estiver USER)
-- ---------------------------------------------------------------------
update public.profiles
   set role = 'ADMIN'
 where id in (
   select id from auth.users where email = 'joaomartinscrf2019@gmail.com'
 )
 and role = 'USER';
