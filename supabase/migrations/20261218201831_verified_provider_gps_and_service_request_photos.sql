-- Djoba Já: trustworthy provider GPS, request locations and private request photos.
ALTER TABLE public.provider_profiles
  ADD COLUMN IF NOT EXISTS location_accuracy_meters double precision,
  ADD COLUMN IF NOT EXISTS location_source text NOT NULL DEFAULT 'needs_confirmation'
    CHECK(location_source IN ('gps','manual','needs_confirmation'));
ALTER TABLE public.provider_profiles
  ALTER COLUMN public_contact_enabled SET DEFAULT true;
-- Previous records did not store GPS accuracy. Their coordinates cannot be trusted.
-- Keep province/district, but require providers to recapture GPS before showing distance.
UPDATE public.provider_profiles
SET latitude=NULL,longitude=NULL,location_accuracy_meters=NULL,location_source='needs_confirmation'
WHERE latitude IS NOT NULL OR longitude IS NOT NULL;
-- Muhala is in Nampula City; repair the known incorrect province selection.
UPDATE public.provider_profiles
SET province='Nampula',latitude=NULL,longitude=NULL,location_accuracy_meters=NULL,location_source='needs_confirmation'
WHERE district ILIKE '%muhala%';
UPDATE public.profiles p SET city='Nampula'
FROM public.provider_profiles pp
WHERE pp.id=p.id AND pp.district ILIKE '%muhala%';
-- The phone number is collected for service contact; approved active providers can be contacted.
UPDATE public.provider_profiles SET public_contact_enabled=true
WHERE verification='approved' AND deactivated_at IS NULL;

ALTER TABLE public.service_requests
  ADD COLUMN IF NOT EXISTS service_latitude double precision,
  ADD COLUMN IF NOT EXISTS service_longitude double precision,
  ADD COLUMN IF NOT EXISTS location_accuracy_meters double precision;

CREATE TABLE IF NOT EXISTS public.service_request_attachments(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 request_id uuid NOT NULL REFERENCES public.service_requests(id) ON DELETE CASCADE,
 uploaded_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
 storage_path text NOT NULL UNIQUE,
 file_name text NOT NULL,
 mime_type text NOT NULL CHECK(mime_type IN ('image/jpeg','image/png','image/webp')),
 size_bytes integer NOT NULL CHECK(size_bytes>0 AND size_bytes<=8388608),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS service_request_attachments_request_idx
 ON public.service_request_attachments(request_id,created_at DESC);
ALTER TABLE public.service_request_attachments ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.service_request_attachments TO authenticated;
DROP POLICY IF EXISTS "request participants read attachments" ON public.service_request_attachments;
CREATE POLICY "request participants read attachments" ON public.service_request_attachments
 FOR SELECT TO authenticated
 USING(
  EXISTS(SELECT 1 FROM public.service_requests r
   WHERE r.id=service_request_attachments.request_id
   AND (r.client_id=(SELECT auth.uid()) OR r.provider_id=(SELECT auth.uid())))
  OR private.is_admin()
 );

INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES('service-request-photos','service-request-photos',false,8388608,ARRAY['image/jpeg','image/png','image/webp'])
ON CONFLICT(id) DO UPDATE SET public=false,file_size_limit=8388608,allowed_mime_types=ARRAY['image/jpeg','image/png','image/webp'];
