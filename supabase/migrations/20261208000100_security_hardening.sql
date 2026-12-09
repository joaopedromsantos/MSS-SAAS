-- =====================================================================
-- Endurecimento de segurança
-- =====================================================================
-- Rode DEPOIS de 20261208000000_soft_delete.sql.
-- Idempotente: pode rodar mais de uma vez.
-- =====================================================================

-- 1) ORDERS: Produção (USER) só mexe nos campos de produção/entrega ------
-- A policy de UPDATE libera USER na linha inteira; este trigger restringe
-- as colunas. Também protege pedidos já cobrados para qualquer papel.
CREATE OR REPLACE FUNCTION public.orders_guard_update()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  r text := public.current_role();
  allowed_user_cols text[] := ARRAY[
    'production_status', 'production_completed_at', 'production_photo_urls',
    'delivered_at', 'updated_at'
  ];
BEGIN
  -- Chamadas sem usuário (SQL Editor / service role) não são restringidas.
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF r = 'USER' THEN
    IF (to_jsonb(NEW) - allowed_user_cols) IS DISTINCT FROM (to_jsonb(OLD) - allowed_user_cols) THEN
      RAISE EXCEPTION 'Sem permissão para alterar estes campos do pedido.' USING ERRCODE = '42501';
    END IF;
    IF OLD.production_status = 'COMPLETED' AND NEW.production_status = 'PENDING' THEN
      RAISE EXCEPTION 'Só gerente ou administrador pode reabrir a produção.' USING ERRCODE = '42501';
    END IF;
  END IF;

  -- Pedido cobrado: dados que entram na cobrança ficam travados.
  IF OLD.is_billed AND NEW.is_billed AND (
       NEW.quantity    IS DISTINCT FROM OLD.quantity OR
       NEW.client_id   IS DISTINCT FROM OLD.client_id OR
       NEW.weight_id   IS DISTINCT FROM OLD.weight_id OR
       NEW.bag_type_id IS DISTINCT FROM OLD.bag_type_id OR
       (NEW.deleted_at IS NOT NULL AND OLD.deleted_at IS NULL)
     ) THEN
    RAISE EXCEPTION 'Pedido já cobrado. Volte a cobrança para pendente antes de alterar ou excluir.'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS orders_guard_update ON public.orders;
CREATE TRIGGER orders_guard_update
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.orders_guard_update();

-- 2) PROFILES: troca de papel protegida ----------------------------------
CREATE OR REPLACE FUNCTION public.profiles_guard_role()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  r text := public.current_role();
BEGIN
  IF auth.uid() IS NULL OR NEW.role IS NOT DISTINCT FROM OLD.role THEN
    RETURN NEW;
  END IF;

  IF r NOT IN ('ADMIN', 'DEV') THEN
    RAISE EXCEPTION 'Sem permissão para alterar papéis.' USING ERRCODE = '42501';
  END IF;

  IF (NEW.role = 'DEV' OR OLD.role = 'DEV') AND r <> 'DEV' THEN
    RAISE EXCEPTION 'Apenas um Dev pode conceder ou alterar a permissão Dev.' USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_guard_role ON public.profiles;
CREATE TRIGGER profiles_guard_role
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.profiles_guard_role();

-- 3) AUDIT LOGS: leitura só para DEV ------------------------------------
-- Esta policy liberava leitura para qualquer usuário logado (policies se
-- somam com OR, então anulava a restrição a DEV).
DROP POLICY IF EXISTS audit_logs_select_authenticated ON public.audit_logs;
DROP POLICY IF EXISTS audit_logs_select_admin ON public.audit_logs;

DROP POLICY IF EXISTS audit_select ON public.audit_logs;
CREATE POLICY audit_select ON public.audit_logs
  FOR SELECT TO authenticated USING (public.current_role() = 'DEV');

-- 4) STORAGE: sem sobrescrever nem apagar arquivos -----------------------
-- Arquivos nunca são apagados (soft delete); remover uma foto só a tira
-- do pedido. Upload continua liberado para usuários logados.
DROP POLICY IF EXISTS "storage_anexos_update" ON storage.objects;
DROP POLICY IF EXISTS "storage_anexos_delete" ON storage.objects;

NOTIFY pgrst, 'reload schema';
