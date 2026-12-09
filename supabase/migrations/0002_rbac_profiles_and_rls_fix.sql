-- CORRECTIVE MIGRATION: Fix profiles table schema and add RLS
-- This script safely handles existing profiles table and completes the RBAC setup

-- 1. Create ENUM if not exists
DO $$ BEGIN
    CREATE TYPE public.role_type AS ENUM ('ADMIN', 'MANAGER', 'USER');
EXCEPTION WHEN duplicate_object THEN null;
END $$;

-- 2. Alter profiles table to add missing columns if they don't exist
ALTER TABLE IF EXISTS public.profiles
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS name text,
  ADD COLUMN IF NOT EXISTS role public.role_type NOT NULL DEFAULT 'USER',
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();

-- 3. Backfill email and name from auth.users for existing profiles
UPDATE public.profiles p
SET
  email = u.email,
  name = COALESCE(u.raw_user_meta_data->>'name', u.email)
FROM auth.users u
WHERE p.id = u.id AND p.email IS NULL;

-- 4. Create or replace trigger function for new users
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, email, name, role)
  VALUES (
    new.id,
    new.email,
    COALESCE(new.raw_user_meta_data->>'name', new.email),
    'USER'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN new;
END $$;

-- 5. Drop old trigger if exists and create new one
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 6. Create trigger to sync email updates
CREATE OR REPLACE FUNCTION public.handle_auth_user_updated()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.profiles
  SET email = new.email
  WHERE id = new.id;
  RETURN new;
END $$;

DROP TRIGGER IF EXISTS on_auth_user_updated ON auth.users;
CREATE TRIGGER on_auth_user_updated
  AFTER UPDATE ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_auth_user_updated();

-- 7. Helper function for efficient role lookup in RLS policies
CREATE OR REPLACE FUNCTION public.current_role()
RETURNS public.role_type LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(role, 'USER') FROM public.profiles WHERE id = auth.uid();
$$;

-- 8. Enable RLS on all tables
ALTER TABLE IF EXISTS public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.weights ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.bag_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.inventory_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.audit_logs ENABLE ROW LEVEL SECURITY;

-- 9. Drop all existing policies to avoid conflicts
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', r.policyname, r.schemaname, r.tablename);
  END LOOP;
END $$;

-- 10. PROFILES policies
CREATE POLICY profiles_select_self_or_admin ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.current_role() = 'ADMIN');

CREATE POLICY profiles_update_admin ON public.profiles
  FOR UPDATE USING (public.current_role() = 'ADMIN')
  WITH CHECK (public.current_role() = 'ADMIN');

-- 11. CLIENTS policies
CREATE POLICY clients_select ON public.clients
  FOR SELECT TO authenticated USING (true);

CREATE POLICY clients_insert ON public.clients
  FOR INSERT TO authenticated WITH CHECK (public.current_role() = 'ADMIN');

CREATE POLICY clients_update ON public.clients
  FOR UPDATE TO authenticated USING (public.current_role() = 'ADMIN')
  WITH CHECK (public.current_role() = 'ADMIN');

CREATE POLICY clients_delete ON public.clients
  FOR DELETE TO authenticated USING (public.current_role() = 'ADMIN');

-- 12. WEIGHTS policies
CREATE POLICY weights_select ON public.weights
  FOR SELECT TO authenticated USING (true);

CREATE POLICY weights_insert ON public.weights
  FOR INSERT TO authenticated WITH CHECK (public.current_role() = 'ADMIN');

CREATE POLICY weights_update ON public.weights
  FOR UPDATE TO authenticated USING (public.current_role() = 'ADMIN')
  WITH CHECK (public.current_role() = 'ADMIN');

CREATE POLICY weights_delete ON public.weights
  FOR DELETE TO authenticated USING (public.current_role() = 'ADMIN');

-- 13. BAG_TYPES policies
CREATE POLICY bag_types_select ON public.bag_types
  FOR SELECT TO authenticated USING (true);

CREATE POLICY bag_types_insert ON public.bag_types
  FOR INSERT TO authenticated WITH CHECK (public.current_role() = 'ADMIN');

CREATE POLICY bag_types_update ON public.bag_types
  FOR UPDATE TO authenticated USING (public.current_role() = 'ADMIN')
  WITH CHECK (public.current_role() = 'ADMIN');

CREATE POLICY bag_types_delete ON public.bag_types
  FOR DELETE TO authenticated USING (public.current_role() = 'ADMIN');

-- 14. INVENTORY_MOVEMENTS policies
CREATE POLICY inventory_select ON public.inventory_movements
  FOR SELECT TO authenticated USING (public.current_role() IN ('ADMIN', 'MANAGER'));

CREATE POLICY inventory_insert ON public.inventory_movements
  FOR INSERT TO authenticated WITH CHECK (public.current_role() IN ('ADMIN', 'MANAGER'));

CREATE POLICY inventory_update ON public.inventory_movements
  FOR UPDATE TO authenticated USING (public.current_role() IN ('ADMIN', 'MANAGER'))
  WITH CHECK (public.current_role() IN ('ADMIN', 'MANAGER'));

CREATE POLICY inventory_delete ON public.inventory_movements
  FOR DELETE TO authenticated USING (public.current_role() IN ('ADMIN', 'MANAGER'));

-- 15. ORDERS policies
CREATE POLICY orders_select ON public.orders
  FOR SELECT TO authenticated USING (true);

CREATE POLICY orders_insert ON public.orders
  FOR INSERT TO authenticated WITH CHECK (public.current_role() IN ('ADMIN', 'MANAGER'));

CREATE POLICY orders_update ON public.orders
  FOR UPDATE TO authenticated USING (
    CASE
      WHEN public.current_role() IN ('ADMIN', 'MANAGER') THEN true
      WHEN public.current_role() = 'USER' THEN true
      ELSE false
    END
  )
  WITH CHECK (
    CASE
      WHEN public.current_role() IN ('ADMIN', 'MANAGER') THEN true
      WHEN public.current_role() = 'USER' THEN true
      ELSE false
    END
  );

CREATE POLICY orders_delete ON public.orders
  FOR DELETE TO authenticated USING (public.current_role() IN ('ADMIN', 'MANAGER'));

-- 16. AUDIT_LOGS policies (immutable)
CREATE POLICY audit_select ON public.audit_logs
  FOR SELECT TO authenticated USING (public.current_role() = 'ADMIN');

CREATE POLICY audit_insert ON public.audit_logs
  FOR INSERT TO authenticated WITH CHECK (true);

-- No UPDATE or DELETE policies = immutable logs

-- 17. Storage policies for anexos_pedidos bucket
INSERT INTO storage.buckets (id, name, public) VALUES ('anexos_pedidos', 'anexos_pedidos', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "storage_anexos_select" ON storage.objects;
DROP POLICY IF EXISTS "storage_anexos_insert" ON storage.objects;
DROP POLICY IF EXISTS "storage_anexos_delete" ON storage.objects;

CREATE POLICY "storage_anexos_select" ON storage.objects
  FOR SELECT USING (bucket_id = 'anexos_pedidos' AND auth.role() = 'authenticated');

CREATE POLICY "storage_anexos_insert" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'anexos_pedidos');

CREATE POLICY "storage_anexos_delete" ON storage.objects
  FOR DELETE USING (bucket_id = 'anexos_pedidos' AND public.current_role() IN ('ADMIN', 'MANAGER'));
