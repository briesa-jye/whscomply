-- Which reminder emails have gone out, so each person is told once and then weekly. Only the daily job (the secret key)
-- reaches it: no policy, and nothing granted to signed-in or signed-out people.
create table public.reminder_log (
  id bigint generated always as identity primary key,
  org_id uuid not null references public.organisations on delete cascade,
  address text not null,
  keys text[] not null,
  sent_at timestamptz not null default now()
);
create index reminder_log_recent on public.reminder_log (org_id, address, sent_at);
alter table public.reminder_log enable row level security;
revoke all on public.reminder_log from public, anon, authenticated;
grant select, insert on public.reminder_log to service_role;
grant select on public.organisations, public.records, public.memberships, public.profiles to service_role;
