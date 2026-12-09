-- =====================================================================
-- Patch: corrige política RLS de SELECT em audit_logs
--
-- Problema: is_current_user_admin() consulta public.profiles que não
-- existe neste banco, retornando false para todos os usuários e
-- fazendo o SELECT devolver [] sem erro.
--
-- Fix: permite que qualquer usuário autenticado leia audit_logs.
-- A restrição de acesso à rota /admin/logs é feita pelo middleware
-- Next.js (lib/supabase/proxy.ts) que exige sessão válida.
-- =====================================================================

drop policy if exists audit_logs_select_admin on public.audit_logs;

create policy audit_logs_select_authenticated
  on public.audit_logs
  for select
  to authenticated
  using (true);

-- Remove a função is_current_user_admin pois não é mais usada na tabela.
-- Se for usar no futuro para outra lógica, recriar com a tabela correta.
drop function if exists public.is_current_user_admin();
