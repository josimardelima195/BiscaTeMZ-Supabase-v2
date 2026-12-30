alter table public.subscription_payments
  drop constraint subscription_payments_transaction_reference_check,
  add constraint subscription_payments_transaction_reference_check check(char_length(transaction_reference) between 3 and 1000);

-- Keep test receipts outside both the revenue ledger and the renewal RPC.
create table public.subscription_test_payments (
 like public.subscription_payments including defaults including constraints,
 primary key(id),
 foreign key(provider_id) references public.profiles(id) on delete cascade,
 foreign key(subscription_id) references public.provider_subscriptions(id) on delete cascade,
 foreign key(reviewed_by) references public.profiles(id) on delete set null
);
alter table public.subscription_test_payments enable row level security;
revoke all on public.subscription_test_payments from public, anon, authenticated;
grant select,insert,update on public.subscription_test_payments to service_role;
create unique index one_pending_test_proof on public.subscription_test_payments(provider_id) where status='pending';
create index test_proofs_provider on public.subscription_test_payments(provider_id,created_at desc);
create index test_proofs_subscription on public.subscription_test_payments(subscription_id);
create index test_proofs_reviewer on public.subscription_test_payments(reviewed_by);

create function public.djoba_paid_months()
returns table(month_key text, total numeric, payments bigint)
language sql stable security invoker set search_path='' as $$
 select to_char(approved_at at time zone 'Africa/Maputo','YYYY-MM'),sum(amount),count(*)
 from public.subscription_payments where status='approved' and approved_at is not null
 group by 1 order by 1 desc;
$$;
revoke all on function public.djoba_paid_months() from public,anon,authenticated;
grant execute on function public.djoba_paid_months() to service_role;
