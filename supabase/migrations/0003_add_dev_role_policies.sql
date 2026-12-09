-- =====================================================================
-- Fase 11b — Adicionar role DEV  (PASSO 2 de 2)
-- =====================================================================
-- Rode este script DEPOIS de 0003_add_dev_role.sql já ter sido commitado.
-- =====================================================================

-- PROFILES: DEV vê todos os perfis e pode editar roles
DROP POLICY IF EXISTS profiles_select_self_or_admin ON public.profiles;
CREATE POLICY profiles_select_self_or_admin ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.current_role() IN ('ADMIN', 'DEV'));

DROP POLICY IF EXISTS profiles_update_admin ON public.profiles;
CREATE POLICY profiles_update_admin ON public.profiles
  FOR UPDATE USING (public.current_role() IN ('ADMIN', 'DEV'))
  WITH CHECK (public.current_role() IN ('ADMIN', 'DEV'));

-- CLIENTS — mutações permitem DEV
DROP POLICY IF EXISTS clients_insert ON public.clients;
CREATE POLICY clients_insert ON public.clients
  FOR INSERT TO authenticated WITH CHECK (public.current_role() IN ('ADMIN', 'DEV'));

DROP POLICY IF EXISTS clients_update ON public.clients;
CREATE POLICY clients_update ON public.clients
  FOR UPDATE TO authenticated
  USING (public.current_role() IN ('ADMIN', 'DEV'))
  WITH CHECK (public.current_role() IN ('ADMIN', 'DEV'));

DROP POLICY IF EXISTS clients_delete ON public.clients;
CREATE POLICY clients_delete ON public.clients
  FOR DELETE TO authenticated USING (public.current_role() IN ('ADMIN', 'DEV'));

-- WEIGHTS — mutações permitem DEV
DROP POLICY IF EXISTS weights_insert ON public.weights;
CREATE POLICY weights_insert ON public.weights
  FOR INSERT TO authenticated WITH CHECK (public.current_role() IN ('ADMIN', 'DEV'));

DROP POLICY IF EXISTS weights_update ON public.weights;
CREATE POLICY weights_update ON public.weights
  FOR UPDATE TO authenticated
  USING (public.current_role() IN ('ADMIN', 'DEV'))
  WITH CHECK (public.current_role() IN ('ADMIN', 'DEV'));

DROP POLICY IF EXISTS weights_delete ON public.weights;
CREATE POLICY weights_delete ON public.weights
  FOR DELETE TO authenticated USING (public.current_role() IN ('ADMIN', 'DEV'));

-- BAG_TYPES — mutações permitem DEV
DROP POLICY IF EXISTS bag_types_insert ON public.bag_types;
CREATE POLICY bag_types_insert ON public.bag_types
  FOR INSERT TO authenticated WITH CHECK (public.current_role() IN ('ADMIN', 'DEV'));

DROP POLICY IF EXISTS bag_types_update ON public.bag_types;
CREATE POLICY bag_types_update ON public.bag_types
  FOR UPDATE TO authenticated
  USING (public.current_role() IN ('ADMIN', 'DEV'))
  WITH CHECK (public.current_role() IN ('ADMIN', 'DEV'));

DROP POLICY IF EXISTS bag_types_delete ON public.bag_types;
CREATE POLICY bag_types_delete ON public.bag_types
  FOR DELETE TO authenticated USING (public.current_role() IN ('ADMIN', 'DEV'));

-- INVENTORY_MOVEMENTS — DEV incluído
DROP POLICY IF EXISTS inventory_select ON public.inventory_movements;
CREATE POLICY inventory_select ON public.inventory_movements
  FOR SELECT TO authenticated USING (public.current_role() IN ('ADMIN', 'MANAGER', 'DEV'));

DROP POLICY IF EXISTS inventory_insert ON public.inventory_movements;
CREATE POLICY inventory_insert ON public.inventory_movements
  FOR INSERT TO authenticated WITH CHECK (public.current_role() IN ('ADMIN', 'MANAGER', 'DEV'));

DROP POLICY IF EXISTS inventory_update ON public.inventory_movements;
CREATE POLICY inventory_update ON public.inventory_movements
  FOR UPDATE TO authenticated
  USING (public.current_role() IN ('ADMIN', 'MANAGER', 'DEV'))
  WITH CHECK (public.current_role() IN ('ADMIN', 'MANAGER', 'DEV'));

DROP POLICY IF EXISTS inventory_delete ON public.inventory_movements;
CREATE POLICY inventory_delete ON public.inventory_movements
  FOR DELETE TO authenticated USING (public.current_role() IN ('ADMIN', 'MANAGER', 'DEV'));

-- ORDERS — DEV incluído nas operações restritas
DROP POLICY IF EXISTS orders_insert ON public.orders;
CREATE POLICY orders_insert ON public.orders
  FOR INSERT TO authenticated WITH CHECK (public.current_role() IN ('ADMIN', 'MANAGER', 'DEV'));

DROP POLICY IF EXISTS orders_delete ON public.orders;
CREATE POLICY orders_delete ON public.orders
  FOR DELETE TO authenticated USING (public.current_role() IN ('ADMIN', 'MANAGER', 'DEV'));

-- AUDIT_LOGS — SELECT agora é exclusivo do DEV (ADMIN perde acesso)
DROP POLICY IF EXISTS audit_select ON public.audit_logs;
CREATE POLICY audit_select ON public.audit_logs
  FOR SELECT TO authenticated USING (public.current_role() = 'DEV');

-- INSERT permanece para todos | sem UPDATE/DELETE = logs imutáveis
