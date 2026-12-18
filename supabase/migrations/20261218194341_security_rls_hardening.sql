-- Hardening applied to the live Djoba Já Supabase project.
CREATE OR REPLACE FUNCTION private.is_conversation_member(p_conversation_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $$
 SELECT EXISTS(SELECT 1 FROM public.conversation_members m
 WHERE m.conversation_id=p_conversation_id AND m.user_id=(SELECT auth.uid()));
$$;
GRANT EXECUTE ON FUNCTION private.is_conversation_member(uuid) TO authenticated,service_role;
DROP POLICY IF EXISTS "members list" ON public.conversation_members;
CREATE POLICY "members list" ON public.conversation_members FOR SELECT
 USING(user_id=(SELECT auth.uid()) OR private.is_conversation_member(conversation_id));
DROP POLICY IF EXISTS "public reviews" ON public.reviews;
CREATE POLICY "participants read reviews" ON public.reviews FOR SELECT
 USING(client_id=(SELECT auth.uid()) OR provider_id=(SELECT auth.uid()) OR private.is_admin());
ALTER FUNCTION public.rls_auto_enable() SET search_path=pg_catalog;
ALTER FUNCTION public.touch_updated_at() SET search_path=pg_catalog;
ALTER FUNCTION public.touch_payment_updated_at() SET search_path=pg_catalog;
REVOKE ALL ON FUNCTION public.rls_auto_enable() FROM PUBLIC,anon,authenticated;
