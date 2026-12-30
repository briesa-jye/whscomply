-- Who may open /admin, besides ADMIN_EMAILS on the server. Only the server's secret key reads or writes it.
create table public.platform_admins (
  email text primary key check (email = lower(email)),
  invited_by text,
  created_at timestamptz not null default now()
);
alter table public.platform_admins enable row level security;
revoke all on public.platform_admins from anon, authenticated;
