-- 0001_multi_photos.sql
-- Permite múltiplos uploads de arte e múltiplas fotos da produção por pedido.
-- - Adiciona colunas array `artwork_urls` e `production_photo_urls` em `orders`.
-- - Faz backfill a partir das colunas singulares existentes (`artwork_url`, `production_photo_url`).
-- - As colunas singulares foram removidas após o backfill — todo o código do app
--   passa a usar exclusivamente os arrays.

begin;

-- 1) Novas colunas como arrays vazios por padrão
alter table public.orders
  add column if not exists artwork_urls text[] not null default '{}'::text[],
  add column if not exists production_photo_urls text[] not null default '{}'::text[];

-- 2) Backfill: copia o valor único existente para o novo array
update public.orders
set artwork_urls = array[artwork_url]
where artwork_url is not null
  and (artwork_urls is null or array_length(artwork_urls, 1) is null);

update public.orders
set production_photo_urls = array[production_photo_url]
where production_photo_url is not null
  and (production_photo_urls is null or array_length(production_photo_urls, 1) is null);

-- 3) Remove as colunas singulares antigas
alter table public.orders
  drop column if exists artwork_url,
  drop column if exists production_photo_url;

commit;
