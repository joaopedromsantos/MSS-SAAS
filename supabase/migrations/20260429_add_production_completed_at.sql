-- Adiciona coluna para registar quando a produção foi concluída.
-- Backfill: pedidos COMPLETED sem data passam a usar order_date como referência.

alter table public.orders
  add column if not exists production_completed_at timestamptz;

update public.orders
  set production_completed_at = order_date
  where production_status = 'COMPLETED'
    and production_completed_at is null;
