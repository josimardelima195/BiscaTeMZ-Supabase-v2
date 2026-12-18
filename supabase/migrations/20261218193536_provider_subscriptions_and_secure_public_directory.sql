-- Djoba Já provider subscriptions, private public directory and monthly billing.
-- Applied to Supabase project ydrabwxdzxqwcpzpvinf as version 20261218193536.
CREATE SCHEMA IF NOT EXISTS private;
ALTER TABLE public.provider_profiles
  ADD COLUMN IF NOT EXISTS subscription_public boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS public_contact_enabled boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS public.subscription_category_prices (
 category text PRIMARY KEY, monthly_price numeric(10,2) NOT NULL CHECK(monthly_price>0),
 active boolean NOT NULL DEFAULT true, updated_by uuid REFERENCES public.profiles(id),
 updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.subscription_category_prices(category,monthly_price) VALUES
 ('Eletricista',99),('Canalizador',99),('Pedreiro',99),('Pintor',99),('Carpinteiro',99),('Serralheiro',99),
 ('Técnico de frio',99),('Mecânico',99),('Motorista',99),('Entregador',99),('Cabeleireiro',99),
 ('Esteticista',99),('Costureira',99),('Cozinheiro',99),('Fotógrafo',99),('Designer',99),('Programador',99),
 ('Professor',99),('Explicador',99),('Psicólogo',149),('Enfermeiro',149),('Consultor',149),
 ('Contabilista',149),('Advogado',149),('Médico',149),('Jardineiro',99),('Limpeza doméstica',99),
 ('Segurança',99),('Outro',99) ON CONFLICT(category) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.subscription_settings (
 id boolean PRIMARY KEY DEFAULT true CHECK(id), mpesa_number text, mpesa_recipient text,
 emola_number text, emola_recipient text, bank_name text, bank_account_name text, bank_nib text,
 payment_instructions text, updated_by uuid REFERENCES public.profiles(id), updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.subscription_settings(id) VALUES(true) ON CONFLICT(id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.provider_subscriptions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), provider_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
 category text NOT NULL, status text NOT NULL DEFAULT 'trial' CHECK(status IN('trial','active','past_due','suspended')),
 trial_started_at timestamptz NOT NULL DEFAULT now(), trial_ends_at timestamptz NOT NULL DEFAULT(now()+interval '30 days'),
 current_period_start timestamptz, current_period_end timestamptz, grace_ends_at timestamptz,
 admin_suspended boolean NOT NULL DEFAULT false, admin_suspension_reason text,
 reminder_3d_sent_at timestamptz, expired_notice_sent_at timestamptz, grace_reminder_sent_at timestamptz,
 suspended_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK(current_period_end IS NULL OR current_period_start IS NULL OR current_period_end>current_period_start)
);
CREATE INDEX IF NOT EXISTS provider_subscriptions_status_expiry_idx
 ON public.provider_subscriptions(status,trial_ends_at,current_period_end,grace_ends_at);

CREATE TABLE IF NOT EXISTS public.subscription_payments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), provider_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
 subscription_id uuid NOT NULL REFERENCES public.provider_subscriptions(id) ON DELETE RESTRICT,
 amount numeric(10,2) NOT NULL CHECK(amount>0), currency text NOT NULL DEFAULT 'MZN' CHECK(currency='MZN'),
 payment_method text NOT NULL CHECK(payment_method IN('mpesa','emola','nib')),
 sender_name text NOT NULL CHECK(char_length(sender_name) BETWEEN 2 AND 120),
 transaction_reference text NOT NULL CHECK(char_length(transaction_reference) BETWEEN 3 AND 120),
 proof_storage_path text NOT NULL, proof_file_name text NOT NULL,
 status text NOT NULL DEFAULT 'pending' CHECK(status IN('pending','approved','rejected')),
 rejection_reason text, submitted_at timestamptz NOT NULL DEFAULT now(), reviewed_by uuid REFERENCES public.profiles(id),
 reviewed_at timestamptz, approved_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS subscription_payments_status_created_idx ON public.subscription_payments(status,created_at DESC);
CREATE INDEX IF NOT EXISTS subscription_payments_provider_created_idx ON public.subscription_payments(provider_id,created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS subscription_payments_one_pending_per_provider ON public.subscription_payments(provider_id) WHERE status='pending';

ALTER TABLE public.subscription_category_prices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_payments ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION private.is_admin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $$ SELECT EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=(SELECT auth.uid()) AND p.role='admin'::public.account_role); $$;
CREATE OR REPLACE FUNCTION private.is_subscription_visible(p_provider_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $$ SELECT EXISTS(SELECT 1 FROM public.provider_subscriptions s WHERE s.provider_id=p_provider_id AND NOT s.admin_suspended AND
 ((s.status='trial' AND s.trial_ends_at>now()) OR (s.status='active' AND s.current_period_end>now()) OR (s.status='past_due' AND s.grace_ends_at>now()))); $$;
GRANT USAGE ON SCHEMA private TO anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION private.is_admin() TO anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION private.is_subscription_visible(uuid) TO anon,authenticated,service_role;

DROP POLICY IF EXISTS "profiles own or admin" ON public.profiles;
CREATE POLICY "profiles own or admin" ON public.profiles FOR SELECT USING(id=(SELECT auth.uid()) OR private.is_admin());
DROP POLICY IF EXISTS "profiles update own" ON public.profiles;
CREATE POLICY "profiles update own" ON public.profiles FOR UPDATE USING(id=(SELECT auth.uid())) WITH CHECK(id=(SELECT auth.uid()));
DROP POLICY IF EXISTS "approved provider location is public" ON public.provider_profiles;
DROP POLICY IF EXISTS "approved providers public" ON public.provider_profiles;
DROP POLICY IF EXISTS "provider own profile" ON public.provider_profiles;
CREATE POLICY "provider profile private read" ON public.provider_profiles FOR SELECT USING(id=(SELECT auth.uid()) OR private.is_admin());
CREATE POLICY "provider profile owner update" ON public.provider_profiles FOR UPDATE USING(id=(SELECT auth.uid())) WITH CHECK(id=(SELECT auth.uid()));
DROP POLICY IF EXISTS "portfolio owner write" ON public.provider_portfolio;
DROP POLICY IF EXISTS "portfolio public read" ON public.provider_portfolio;
CREATE POLICY "portfolio owner and active public" ON public.provider_portfolio FOR ALL
 USING(provider_id=(SELECT auth.uid()) OR private.is_admin() OR private.is_subscription_visible(provider_id))
 WITH CHECK(provider_id=(SELECT auth.uid()) OR private.is_admin());
DROP POLICY IF EXISTS "documents private" ON public.provider_documents;
CREATE POLICY "documents private" ON public.provider_documents FOR SELECT USING(provider_id=(SELECT auth.uid()) OR private.is_admin());
DROP POLICY IF EXISTS "admins read access logs" ON public.admin_access_logs;
CREATE POLICY "admins read access logs" ON public.admin_access_logs FOR SELECT USING(private.is_admin());
DROP POLICY IF EXISTS "requests participants" ON public.service_requests;
CREATE POLICY "requests participants" ON public.service_requests FOR SELECT USING(client_id=(SELECT auth.uid()) OR provider_id=(SELECT auth.uid()) OR private.is_admin());
DROP POLICY IF EXISTS "payment participants or admin" ON public.service_payments;
CREATE POLICY "payment participants or admin" ON public.service_payments FOR SELECT USING(payer_id=(SELECT auth.uid()) OR provider_id=(SELECT auth.uid()) OR private.is_admin());
DROP POLICY IF EXISTS "payment participants insert" ON public.service_payments;
DROP POLICY IF EXISTS "public open quick jobs" ON public.quick_jobs;
CREATE POLICY "public open quick jobs" ON public.quick_jobs FOR SELECT USING(
 (status='open' AND (expires_at IS NULL OR expires_at>now())) OR owner_id=(SELECT auth.uid()) OR private.is_admin());
DROP POLICY IF EXISTS "my sos" ON public.sos_alerts;
CREATE POLICY "my sos" ON public.sos_alerts FOR SELECT USING(owner_id=(SELECT auth.uid()) OR private.is_admin());
DROP POLICY IF EXISTS "my notifications" ON public.notifications;
CREATE POLICY "my notifications" ON public.notifications FOR SELECT USING(user_id=(SELECT auth.uid()));
CREATE POLICY "provider reads own subscription" ON public.provider_subscriptions FOR SELECT TO authenticated USING(provider_id=(SELECT auth.uid()) OR private.is_admin());
CREATE POLICY "provider reads own subscription payments" ON public.subscription_payments FOR SELECT TO authenticated USING(provider_id=(SELECT auth.uid()) OR private.is_admin());
CREATE POLICY "subscription prices are public" ON public.subscription_category_prices FOR SELECT TO anon,authenticated USING(active=true);
CREATE POLICY "subscription settings admin only" ON public.subscription_settings FOR SELECT TO authenticated USING(private.is_admin());

REVOKE UPDATE ON public.profiles FROM anon,authenticated;
REVOKE UPDATE ON public.provider_profiles FROM anon,authenticated;
REVOKE INSERT,UPDATE,DELETE ON public.service_payments FROM anon,authenticated;
REVOKE ALL ON public.subscription_settings FROM anon,authenticated;
REVOKE INSERT,UPDATE,DELETE ON public.subscription_category_prices FROM anon,authenticated;
REVOKE INSERT,UPDATE,DELETE ON public.provider_subscriptions FROM anon,authenticated;
REVOKE INSERT,UPDATE,DELETE ON public.subscription_payments FROM anon,authenticated;
GRANT SELECT ON public.subscription_category_prices TO anon,authenticated;
GRANT SELECT ON public.provider_subscriptions,public.subscription_payments TO authenticated;
REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC,anon,authenticated;

INSERT INTO public.provider_subscriptions(provider_id,category,status,trial_started_at,trial_ends_at)
SELECT id,category,'trial',now(),now()+interval '30 days' FROM public.provider_profiles
ON CONFLICT(provider_id) DO NOTHING;
UPDATE public.provider_profiles pp SET subscription_public=EXISTS(
 SELECT 1 FROM public.provider_subscriptions s WHERE s.provider_id=pp.id AND s.status='trial' AND s.trial_ends_at>now() AND NOT s.admin_suspended);

INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES('subscription-proofs','subscription-proofs',false,8388608,ARRAY['image/jpeg','image/png','image/webp','application/pdf'])
ON CONFLICT(id) DO UPDATE SET public=false,file_size_limit=8388608,allowed_mime_types=ARRAY['image/jpeg','image/png','image/webp','application/pdf'];

CREATE OR REPLACE FUNCTION public.approve_subscription_payment(p_payment_id uuid,p_admin_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_payment public.subscription_payments%ROWTYPE; v_subscription public.provider_subscriptions%ROWTYPE; v_base timestamptz; v_end timestamptz;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=p_admin_id AND p.role='admin'::public.account_role) THEN RAISE EXCEPTION 'Aprovação reservada à administração.'; END IF;
 SELECT * INTO v_payment FROM public.subscription_payments WHERE id=p_payment_id FOR UPDATE;
 IF NOT FOUND OR v_payment.status<>'pending' THEN RAISE EXCEPTION 'Comprovativo inexistente ou já analisado.'; END IF;
 SELECT * INTO v_subscription FROM public.provider_subscriptions WHERE provider_id=v_payment.provider_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Assinatura não encontrada.'; END IF;
 v_base:=CASE WHEN v_subscription.status IN('trial','active') AND COALESCE(v_subscription.current_period_end,v_subscription.trial_ends_at)>now()
 THEN COALESCE(v_subscription.current_period_end,v_subscription.trial_ends_at) ELSE now() END;
 v_end:=v_base+interval '30 days';
 UPDATE public.subscription_payments SET status='approved',reviewed_by=p_admin_id,reviewed_at=now(),approved_at=now(),rejection_reason=NULL,updated_at=now() WHERE id=p_payment_id;
 UPDATE public.provider_subscriptions SET status=CASE WHEN admin_suspended THEN 'suspended' ELSE 'active' END,current_period_start=v_base,current_period_end=v_end,grace_ends_at=NULL,reminder_3d_sent_at=NULL,expired_notice_sent_at=NULL,grace_reminder_sent_at=NULL,suspended_at=CASE WHEN admin_suspended THEN suspended_at ELSE NULL END,updated_at=now() WHERE provider_id=v_payment.provider_id;
 UPDATE public.provider_profiles SET subscription_public=(NOT v_subscription.admin_suspended AND deactivated_at IS NULL) WHERE id=v_payment.provider_id;
 INSERT INTO public.notifications(user_id,title,body,href) VALUES(v_payment.provider_id,'Assinatura renovada','O seu pagamento foi confirmado. A assinatura do Djoba Já foi renovada por 30 dias.','/conta#assinatura');
 INSERT INTO public.admin_access_logs(admin_id,resource_type,resource_id,action) VALUES(p_admin_id,'subscription_payment',p_payment_id,'approve');
 RETURN jsonb_build_object('ok',true,'period_start',v_base,'period_end',v_end);
END; $$;
REVOKE ALL ON FUNCTION public.approve_subscription_payment(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.approve_subscription_payment(uuid,uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.process_provider_subscriptions()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE r record;
BEGIN
 FOR r IN SELECT s.provider_id,s.status,CASE WHEN s.status='trial' THEN s.trial_ends_at ELSE s.current_period_end END expires_at,s.grace_ends_at,s.reminder_3d_sent_at,s.grace_reminder_sent_at
 FROM public.provider_subscriptions s WHERE s.admin_suspended=false LOOP
  IF r.status IN('trial','active') AND r.expires_at<=now() THEN
   UPDATE public.provider_subscriptions SET status='past_due',grace_ends_at=r.expires_at+interval '3 days',expired_notice_sent_at=now(),updated_at=now() WHERE provider_id=r.provider_id;
   INSERT INTO public.notifications(user_id,title,body,href) VALUES(r.provider_id,'Assinatura expirada','A sua assinatura expirou. Tem 3 dias de tolerância para enviar o comprovativo e evitar a suspensão do perfil.','/conta#assinatura');
  ELSIF r.status IN('trial','active') AND r.expires_at<=now()+interval '3 days' AND r.reminder_3d_sent_at IS NULL THEN
   UPDATE public.provider_subscriptions SET reminder_3d_sent_at=now(),updated_at=now() WHERE provider_id=r.provider_id;
   INSERT INTO public.notifications(user_id,title,body,href) VALUES(r.provider_id,'A sua assinatura termina em breve','A sua assinatura do Djoba Já termina dentro de 3 dias. Renove agora para continuar a receber pedidos de serviços.','/conta#assinatura');
  ELSIF r.status='past_due' AND r.grace_ends_at<=now() THEN
   UPDATE public.provider_subscriptions SET status='suspended',suspended_at=now(),updated_at=now() WHERE provider_id=r.provider_id;
   UPDATE public.provider_profiles SET subscription_public=false WHERE id=r.provider_id;
   INSERT INTO public.notifications(user_id,title,body,href) VALUES(r.provider_id,'Perfil temporariamente suspenso','O período de tolerância terminou. O seu perfil deixou de aparecer nas pesquisas e não pode receber novos pedidos. Pode renovar a assinatura a qualquer momento.','/conta#assinatura');
  ELSIF r.status='past_due' AND r.grace_ends_at<=now()+interval '1 day' AND r.grace_reminder_sent_at IS NULL THEN
   UPDATE public.provider_subscriptions SET grace_reminder_sent_at=now(),updated_at=now() WHERE provider_id=r.provider_id;
   INSERT INTO public.notifications(user_id,title,body,href) VALUES(r.provider_id,'Último dia de tolerância','A tolerância da sua assinatura termina em breve. Envie o comprovativo para manter o perfil activo.','/conta#assinatura');
  END IF;
 END LOOP;
END; $$;
REVOKE ALL ON FUNCTION public.process_provider_subscriptions() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.process_provider_subscriptions() TO service_role;

DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM pg_available_extensions WHERE name='pg_cron') THEN
  CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
  IF EXISTS(SELECT 1 FROM cron.job WHERE jobname='djoba-provider-subscriptions-daily') THEN PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname='djoba-provider-subscriptions-daily'; END IF;
  PERFORM cron.schedule('djoba-provider-subscriptions-daily','0 6 * * *','SELECT public.process_provider_subscriptions();');
 END IF;
END; $$;
