-- One briefing a day for each company: what its records showed as due. Only the server, with the secret key, writes it.
create table public.briefings (
  org_id uuid not null references public.organisations (id) on delete cascade,
  day date not null,
  total integer not null,
  items jsonb not null,
  summary text,
  created_at timestamptz not null default now(),
  primary key (org_id, day)
);
alter table public.briefings enable row level security;
revoke all on public.briefings from anon, authenticated;
grant select on public.briefings to authenticated;
-- the people who run the company; it names workers and what has lapsed, so not for anyone else
create policy briefings_read on public.briefings for select to authenticated
  using (private.role_in(org_id) in ('Owner', 'Admin', 'Site manager'));
