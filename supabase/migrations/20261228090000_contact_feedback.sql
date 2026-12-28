create table public.contact_feedback (
 provider_id uuid references public.provider_profiles(id) on delete cascade,
 client_id uuid references public.profiles(id) on delete cascade,
 rating smallint not null check (rating between 1 and 5),
 primary key(provider_id,client_id),check(provider_id<>client_id)
);
create table public.profile_audience (
 provider_id uuid references public.provider_profiles(id) on delete cascade,
 month_start date not null, visitor_hash text not null,
 primary key(provider_id,month_start,visitor_hash)
);
alter table public.contact_feedback enable row level security;
alter table public.profile_audience enable row level security;
revoke all on public.contact_feedback,public.profile_audience from public,anon,authenticated;
grant select,insert,update on public.contact_feedback,public.profile_audience to service_role;
create function public.djoba_metrics(target uuid) returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('visitors',(select count(*) from public.profile_audience where provider_id=target and month_start=date_trunc('month',now() at time zone 'Africa/Maputo')::date),
 'rating',round(avg(rating),1),'total',count(*)) from public.contact_feedback where provider_id=target;
$$;
revoke all on function public.djoba_metrics(uuid) from public,anon,authenticated;
grant execute on function public.djoba_metrics(uuid) to service_role;
