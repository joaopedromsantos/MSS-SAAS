-- =====================================================================
-- Audit Trail — registra mutações (CREATE / UPDATE / DELETE) das Server
-- Actions. Leituras (GET) NÃO são registradas — apenas mutações.
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- Enums (idempotentes)
-- ---------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_type where typname = 'audit_action') then
    create type audit_action as enum ('CREATE', 'UPDATE', 'DELETE');
  end if;
  if not exists (select 1 from pg_type where typname = 'audit_status') then
    create type audit_status as enum ('SUCCESS', 'FAILED');
  end if;
end$$;

-- ---------------------------------------------------------------------
-- Tabela
-- ---------------------------------------------------------------------
create table if not exists public.audit_logs (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  action      audit_action not null,
  entity      varchar(64)  not null,
  record_id   varchar(128),
  user_id     uuid references auth.users(id) on delete set null,
  status      audit_status not null default 'SUCCESS',
  metadata    jsonb        not null default '{}'::jsonb
);

comment on table  public.audit_logs is 'Trilha de auditoria de mutações (Create/Update/Delete) do sistema.';
comment on column public.audit_logs.action    is 'Tipo de mutação executada.';
comment on column public.audit_logs.entity    is 'Nome do módulo/tabela alvo (ex: clients, orders).';
comment on column public.audit_logs.record_id is 'ID do registro alterado (string p/ aceitar UUID e numéricos).';
comment on column public.audit_logs.user_id   is 'Usuário (auth.users) que executou a ação. Nulo se executado pelo sistema.';
comment on column public.audit_logs.status    is 'SUCCESS quando a operação concluiu, FAILED quando lançou erro.';
comment on column public.audit_logs.metadata  is 'Payload flexível: { before, after, error, request_id, ... }.';

-- ---------------------------------------------------------------------
-- Índices para os filtros mais comuns na UI
-- ---------------------------------------------------------------------
create index if not exists audit_logs_created_at_idx on public.audit_logs (created_at desc);
create index if not exists audit_logs_entity_idx     on public.audit_logs (entity);
create index if not exists audit_logs_action_idx     on public.audit_logs (action);
create index if not exists audit_logs_status_idx     on public.audit_logs (status);
create index if not exists audit_logs_user_idx       on public.audit_logs (user_id);
create index if not exists audit_logs_metadata_gin   on public.audit_logs using gin (metadata);

-- ---------------------------------------------------------------------
-- Função utilitária: o usuário corrente é admin?
-- (lê profiles.role; ignora silenciosamente se a tabela não existir)
-- ---------------------------------------------------------------------
create or replace function public.is_current_user_admin()
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role text;
begin
  if auth.uid() is null then
    return false;
  end if;

  begin
    select role::text
      into v_role
      from public.profiles
     where id = auth.uid()
     limit 1;
  exception when undefined_table then
    return false;
  end;

  return v_role = 'ADMIN';
end;
$$;

-- ---------------------------------------------------------------------
-- Row Level Security
--   • INSERT: qualquer usuário autenticado pode registrar (Server
--     Actions rodam no contexto do usuário logado).
--   • SELECT: somente perfil ADMIN.
--   • UPDATE / DELETE: ninguém — auditoria é imutável.
-- ---------------------------------------------------------------------
alter table public.audit_logs enable row level security;
alter table public.audit_logs force row level security;

drop policy if exists audit_logs_insert_authenticated on public.audit_logs;
create policy audit_logs_insert_authenticated
  on public.audit_logs
  for insert
  to authenticated
  with check (
    user_id is null or user_id = auth.uid()
  );

drop policy if exists audit_logs_select_admin on public.audit_logs;
create policy audit_logs_select_admin
  on public.audit_logs
  for select
  to authenticated
  using ( public.is_current_user_admin() );

-- update / delete: nenhuma policy => negado por padrão (RLS habilitado).

-- ---------------------------------------------------------------------
-- Permissões
-- ---------------------------------------------------------------------
grant usage on schema public to authenticated;
grant select, insert on public.audit_logs to authenticated;
revoke update, delete on public.audit_logs from authenticated;
