-- How much of its monthly AI allowance each company has used. Only the function below writes it.
-- requests: things a person asked for. calls: every call to the model, since one request can take several.
create table public.ai_usage (
  org_id uuid not null references public.organisations (id) on delete cascade,
  month date not null,
  requests integer not null default 0,
  calls integer not null default 0,
  primary key (org_id, month)
);
alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;

-- Take one call from the caller's company's allowance. False, and nothing counted, once it is used up.
-- The cap comes from the server, which knows the plan. Someone calling this directly can only use up their own.
create function public.use_ai(org uuid, is_request boolean, cap integer) returns boolean
language plpgsql security definer set search_path = '' as $$
declare this_month date := date_trunc('month', now() at time zone 'Australia/Sydney')::date;
begin
  if not exists (select 1 from public.memberships m where m.org_id = org and m.user_id = (select auth.uid())) then
    return false;
  end if;
  insert into public.ai_usage (org_id, month) values (org, this_month) on conflict do nothing;
  update public.ai_usage u
     set requests = u.requests + is_request::integer, calls = u.calls + 1
   where u.org_id = org and u.month = this_month
     and (not is_request or u.requests < cap)
     -- a request normally takes a few calls; this stops one that never ends, or calls passed off as follow-ups
     and u.calls < cap * 6;
  return found;
end $$;
revoke all on function public.use_ai(uuid, boolean, integer) from public, anon;
grant execute on function public.use_ai(uuid, boolean, integer) to authenticated;
