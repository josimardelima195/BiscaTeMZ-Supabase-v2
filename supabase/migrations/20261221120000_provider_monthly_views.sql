create table if not exists public.provider_monthly_views (
  provider_id uuid references public.provider_profiles(id) on delete cascade,
  month_start date not null,
  visits bigint not null default 0,
  primary key(provider_id, month_start)
);
alter table public.provider_monthly_views enable row level security;
revoke all on public.provider_monthly_views from public, anon, authenticated;
grant select,insert,update on public.provider_monthly_views to service_role;

create or replace function public.record_provider_visit(target_id uuid)
returns void language sql security invoker set search_path='' as $$
  insert into public.provider_monthly_views(provider_id,month_start,visits)
  select id,date_trunc('month',now() at time zone 'Africa/Maputo')::date,1
  from public.provider_profiles
  where id=target_id and verification='approved' and subscription_public and deactivated_at is null
  on conflict(provider_id,month_start) do update set visits=public.provider_monthly_views.visits+1;
$$;
revoke execute on function public.record_provider_visit(uuid) from public, anon, authenticated;
grant execute on function public.record_provider_visit(uuid) to service_role;
