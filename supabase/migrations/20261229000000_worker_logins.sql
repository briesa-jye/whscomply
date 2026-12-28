-- Worker sign-ins. A worker's account is linked to their record in the company. Workers still have no access to the
-- records table: everything they see and change goes through the functions below, which only ever touch their own part.

alter table public.invitations add column person_id text check (person_id is null or length(person_id) between 1 and 100);
alter table public.invitations add constraint worker_invite_names_a_person check (role <> 'Worker' or person_id is not null) not valid;
alter table public.memberships add column person_id text;
create unique index memberships_person_idx on public.memberships (org_id, person_id) where person_id is not null;
grant insert (person_id) on public.invitations to authenticated;

create or replace function public.accept_invitation(invitation uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare inv public.invitations;
begin
  select i.* into inv from public.invitations i
    join auth.users u on u.id = auth.uid() and u.email_confirmed_at is not null and lower(u.email) = i.email
    where i.id = invitation and i.accepted_at is null and i.expires_at > now()
    for update of i;
  if inv.id is null then raise exception 'This invitation is not valid for your account'; end if;
  insert into public.memberships (org_id, user_id, role, person_id) values (inv.org_id, auth.uid(), inv.role, inv.person_id)
    on conflict (org_id, user_id) do nothing;
  update public.invitations set accepted_at = now() where id = inv.id;
  return inv.org_id;
end $$;

-- a worker does not get the team list, only their own membership and profile
drop policy "see the team" on public.memberships;
create policy "see the team" on public.memberships for select to authenticated
  using (user_id = (select auth.uid()) or private.role_in(org_id) <> 'Worker');
drop policy "own profile and colleagues" on public.profiles;
create policy "own profile and colleagues" on public.profiles for select to authenticated
  using (user_id = (select auth.uid()) or exists (
    select 1 from public.memberships m where m.user_id = profiles.user_id and private.role_in(m.org_id) <> 'Worker'));

-- the signed-in worker's company and record. Nothing comes back once they are removed or their record is deleted.
create function private.worker_me(out org uuid, out person text)
language sql stable security definer set search_path = '' as $$
  select m.org_id, m.person_id from public.memberships m
  join public.records r on r.org_id = m.org_id and r.collection = 'workers' and r.id = m.person_id and r.deleted_at is null
  where m.user_id = (select auth.uid()) and m.role = 'Worker'
  order by m.created_at limit 1
$$;

create function private.only(o jsonb, keys text[]) returns jsonb language sql immutable set search_path = '' as $$
  select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) from jsonb_each(o) where key = any (keys)
$$;

create function private.mine(list jsonb, person text) returns jsonb language sql immutable set search_path = '' as $$
  select case when coalesce(list, '[]'::jsonb) ? person then jsonb_build_array(person) else '[]'::jsonb end
$$;

create function public.worker_workspace() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me record; own public.records; w jsonb; out jsonb;
begin
  select * into me from private.worker_me();
  if me.org is null then raise exception 'This account is not linked to a worker'; end if;
  select * into own from public.records where org_id = me.org and collection = 'workers' and id = me.person;
  w := own.data -> 'v';

  select jsonb_agg(x) into out from (
    select jsonb_build_object('collection', 'workers', 'id', own.id, 'project_id', null, 'data', own.data, 'version', own.version) as x
    union all
    select jsonb_build_object('collection', 'projects', 'id', r.id, 'project_id', r.project_id, 'version', r.version, 'data', jsonb_build_object(
      'n', r.data -> 'n',
      'v', jsonb_build_object('client', '', 'hours', 0, 'onSite', '[]'::jsonb, 'inductionTopics', '[]'::jsonb, 'locations', '[]'::jsonb)
        || private.only(r.data -> 'v', array['id', 'name', 'address', 'stage', 'status', 'start', 'manager', 'assembly', 'hospital', 'emergencyContact', 'wardens', 'locations', 'inductionTopics'])))
      from public.records r
      where r.org_id = me.org and r.collection = 'projects' and r.deleted_at is null and coalesce(w -> 'projects', '[]'::jsonb) ? r.id
    union all
    select jsonb_build_object('collection', 'subs', 'id', r.id, 'project_id', null, 'version', r.version, 'data', jsonb_build_object(
      'n', r.data -> 'n',
      'v', jsonb_build_object('contact', '', 'phone', '', 'projects', '[]'::jsonb, 'approved', true, 'docs', '[]'::jsonb) || private.only(r.data -> 'v', array['id', 'name', 'trade'])))
      from public.records r
      where r.org_id = me.org and r.collection = 'subs' and r.deleted_at is null and r.id = w ->> 'company'
    union all
    select jsonb_build_object('collection', 'talks', 'id', r.id, 'project_id', r.project_id, 'version', r.version, 'data', jsonb_build_object(
      'n', r.data -> 'n',
      'v', private.only(r.data -> 'v', array['id', 'projectId', 'kind', 'topic', 'date', 'time', 'presenter', 'notes', 'status'])
        || jsonb_build_object(
          'expected', private.mine(r.data -> 'v' -> 'expected', me.person),
          'attended', private.mine(r.data -> 'v' -> 'attended', me.person),
          'sentTo', private.mine(r.data -> 'v' -> 'sentTo', me.person),
          'signatures', coalesce((select jsonb_agg(s) from jsonb_array_elements(coalesce(r.data -> 'v' -> 'signatures', '[]'::jsonb)) s where s ->> 'workerId' = me.person), '[]'::jsonb))))
      from public.records r
      where r.org_id = me.org and r.collection = 'talks' and r.deleted_at is null
        and (coalesce(r.data -> 'v' -> 'sentTo', '[]'::jsonb) ? me.person or coalesce(r.data -> 'v' -> 'expected', '[]'::jsonb) ? me.person)
    union all
    select jsonb_build_object('collection', 'settings', 'id', '_', 'project_id', null, 'version', r.version, 'data', jsonb_build_object('v',
      private.only(r.data -> 'v', array['company', 'warnDays'])
        || jsonb_build_object('signatures', private.only(coalesce(r.data -> 'v' -> 'signatures', '{}'::jsonb), array[me.person]))))
      from public.records r
      where r.org_id = me.org and r.collection = 'settings' and r.id = '_'
  ) rows;
  return jsonb_build_object('org', me.org, 'company', (select name from public.organisations where id = me.org), 'person', me.person, 'rows', coalesce(out, '[]'::jsonb));
end $$;

-- a drawn signature is an SVG path: only the letters and numbers of one, and not too big
create function private.good_path(path text) returns boolean language sql immutable set search_path = '' as $$
  select path is not null and length(path) between 2 and 40000 and path ~ '^[MLHVCSQTAZmlhvcsqtaz0-9 ,.-]+$'
$$;

create function public.worker_sign(talk text, path text, zone text default 'Australia/Sydney') returns void
language plpgsql security definer set search_path = '' as $$
declare
  me record; r public.records; v jsonb; local_now timestamp;
begin
  select * into me from private.worker_me();
  if me.org is null then raise exception 'This account is not linked to a worker'; end if;
  if not private.good_path(path) then raise exception 'That signature could not be read'; end if;
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = zone) then zone := 'Australia/Sydney'; end if;
  local_now := now() at time zone zone;

  select * into r from public.records where org_id = me.org and collection = 'talks' and id = talk and deleted_at is null for update;
  v := r.data -> 'v';
  if r.id is null or not (coalesce(v -> 'sentTo', '[]'::jsonb) ? me.person or coalesce(v -> 'expected', '[]'::jsonb) ? me.person) then
    raise exception 'You have not been added to this one';
  end if;
  if coalesce(v ->> 'status', case when v ->> 'date' >= to_char(local_now, 'YYYY-MM-DD') then 'Scheduled' else 'Completed' end) = 'Completed' then
    raise exception 'This one has finished';
  end if;
  if exists (select 1 from jsonb_array_elements(coalesce(v -> 'signatures', '[]'::jsonb)) s where s ->> 'workerId' = me.person) then return; end if;

  v := v || jsonb_build_object(
    'signatures', coalesce(v -> 'signatures', '[]'::jsonb) || jsonb_build_array(jsonb_build_object('workerId', me.person, 'at', to_char(local_now, 'YYYY-MM-DD HH24:MI'), 'path', path, 'mode', 'profile')),
    'attended', case when coalesce(v -> 'attended', '[]'::jsonb) ? me.person then v -> 'attended' else coalesce(v -> 'attended', '[]'::jsonb) || to_jsonb(me.person) end,
    'expected', case when coalesce(v -> 'expected', '[]'::jsonb) ? me.person then v -> 'expected' else coalesce(v -> 'expected', '[]'::jsonb) || to_jsonb(me.person) end);
  update public.records set data = jsonb_set(data, '{v}', v) where org_id = me.org and collection = 'talks' and id = talk;
end $$;

create function public.worker_update_me(phone text, email text, alerts jsonb default null) returns void
language plpgsql security definer set search_path = '' as $$
declare me record;
begin
  select * into me from private.worker_me();
  if me.org is null then raise exception 'This account is not linked to a worker'; end if;
  if length(coalesce(phone, '')) > 40 or length(coalesce(email, '')) > 200 or length(coalesce(alerts::text, '')) > 4000
     or (alerts is not null and jsonb_typeof(alerts) <> 'object') then
    raise exception 'That is too long';
  end if;
  update public.records set data = jsonb_set(data, '{v}', (data -> 'v')
      || jsonb_build_object('phone', coalesce(phone, ''), 'email', coalesce(email, ''))
      || case when alerts is null then '{}'::jsonb else jsonb_build_object('alertPrefs', alerts) end)
    where org_id = me.org and collection = 'workers' and id = me.person;
end $$;

create function public.worker_save_signature(path text) returns void
language plpgsql security definer set search_path = '' as $$
declare me record; all_signatures jsonb;
begin
  select * into me from private.worker_me();
  if me.org is null then raise exception 'This account is not linked to a worker'; end if;
  if path is not null and not private.good_path(path) then raise exception 'That signature could not be read'; end if;
  select coalesce(data -> 'v' -> 'signatures', '{}'::jsonb) into all_signatures from public.records
    where org_id = me.org and collection = 'settings' and id = '_' for update;
  if not found then return; end if;
  all_signatures := case when path is null then all_signatures - me.person else all_signatures || jsonb_build_object(me.person, path) end;
  update public.records set data = jsonb_set(data, '{v,signatures}', all_signatures) where org_id = me.org and collection = 'settings' and id = '_';
end $$;

revoke all on function private.worker_me(), private.only(jsonb, text[]), private.mine(jsonb, text), private.good_path(text) from public, anon, authenticated;
revoke all on function public.worker_workspace(), public.worker_sign(text, text, text), public.worker_update_me(text, text, jsonb), public.worker_save_signature(text) from public, anon;
grant execute on function public.worker_workspace(), public.worker_sign(text, text, text), public.worker_update_me(text, text, jsonb), public.worker_save_signature(text) to authenticated;
