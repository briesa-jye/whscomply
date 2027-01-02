-- Enterprise and demo enquiries, and errors the site ran into. Only the server's secret key reads or writes either.
create table public.enquiries (
  id bigint generated always as identity primary key,
  details jsonb not null,
  emailed boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.enquiries enable row level security;
revoke all on public.enquiries from anon, authenticated;

create table public.app_errors (
  fingerprint text primary key,
  source text not null check (source in ('server', 'browser')),
  message text not null,
  place text not null default '',
  times integer not null default 1,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  alerted_at timestamptz
);
alter table public.app_errors enable row level security;
revoke all on public.app_errors from anon, authenticated;

-- Counts an error and says whether to email about it: once a day for each kind, and no more than five emails an hour.
-- Past 100 new kinds in an hour nothing more is kept, so a flood cannot fill the table.
create function public.record_error(fp text, src text, msg text, at_place text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare last_alert timestamptz;
begin
  update public.app_errors set times = times + 1, last_seen = now() where fingerprint = fp returning alerted_at into last_alert;
  if not found then
    if (select count(*) from public.app_errors where first_seen > now() - interval '1 hour') >= 100 then return false; end if;
    insert into public.app_errors (fingerprint, source, message, place) values (fp, src, msg, at_place) on conflict do nothing;
    if not found then return false; end if;
  end if;
  if last_alert > now() - interval '1 day' then return false; end if;
  if (select count(*) from public.app_errors where alerted_at > now() - interval '1 hour') >= 5 then return false; end if;
  update public.app_errors set alerted_at = now() where fingerprint = fp;
  return true;
end $$;
revoke all on function public.record_error(text, text, text, text) from public, anon, authenticated;
grant execute on function public.record_error(text, text, text, text) to service_role;
