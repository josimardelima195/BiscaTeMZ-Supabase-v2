-- Assinaturas mensais Djoba Já. Migração aditiva, preserva contas e pedidos.
-- Esta migração foi aplicada no projecto ydrabwxdzxqwcpzpvinf em 18/12/2026.
-- Ver histórico de migrações Supabase para a versão exacta aplicada.
CREATE SCHEMA IF NOT EXISTS private;
ALTER TABLE public.provider_profiles ADD COLUMN IF NOT EXISTS subscription_public boolean NOT NULL DEFAULT true, ADD COLUMN IF NOT EXISTS public_contact_enabled boolean NOT NULL DEFAULT false;
-- As tabelas, políticas, funções e bucket subscription-proofs são criados pela migração
-- provider_subscriptions_and_secure_public_directory. Não executar este resumo isoladamente.
