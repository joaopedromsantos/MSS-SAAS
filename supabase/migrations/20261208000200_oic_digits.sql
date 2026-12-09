-- OIC aceita somente números e barras (ex.: 002/8790/2324 ou 3456).
-- NOT VALID: vale para inserts/updates novos sem travar pedidos antigos que
-- já tenham letras. Para conferir os antigos:
--   select id, oic from public.orders where oic !~ '^[0-9/]*$';
-- Depois de corrigi-los, rode: alter table public.orders validate constraint orders_oic_digits;

alter table public.orders drop constraint if exists orders_oic_digits;
alter table public.orders
  add constraint orders_oic_digits check (oic is null or oic ~ '^[0-9/]*$') not valid;
