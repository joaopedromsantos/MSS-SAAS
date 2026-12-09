-- =====================================================================
-- Fase 11b — Adicionar role DEV  (PASSO 1 de 2)
-- =====================================================================
-- IMPORTANTE: Rode este script PRIMEIRO, sozinho.
-- Depois rode 0003_add_dev_role_policies.sql em uma segunda execução.
--
-- Motivo: ALTER TYPE ADD VALUE precisa ser commitado antes que o novo
-- valor possa ser referenciado em políticas RLS na mesma sessão.
-- =====================================================================

ALTER TYPE public.role_type ADD VALUE IF NOT EXISTS 'DEV';
