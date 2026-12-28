-- Subcontractor sign-ins. The account is linked to the subcontractor's record. Like a worker it has no access to the
-- records table: it reads and changes its own business, crew and the SWMS they sign through the functions below.

alter table public.invitations drop constraint worker_invite_names_a_person;
alter table public.invitations add constraint worker_invite_names_a_person
  check (role not in ('Worker', 'Subcontractor') or person_id is not null) not valid;
-- one sign-in per worker; a subcontracting business may have more than one
drop index public.memberships_person_idx;
create unique index memberships_person_idx on public.memberships (org_id, person_id) where person_id is not null and role = 'Worker';

-- only the office sees the team
drop policy "see the team" on public.memberships;
create policy "see the team" on public.memberships for select to authenticated
  using (user_id = (select auth.uid()) or private.role_in(org_id) in ('Owner', 'Admin', 'Site manager', 'Inspector'));
drop policy "own profile and colleagues" on public.profiles;
create policy "own profile and colleagues" on public.profiles for select to authenticated
  using (user_id = (select auth.uid()) or exists (
    select 1 from public.memberships m where m.user_id = profiles.user_id and private.role_in(m.org_id) in ('Owner', 'Admin', 'Site manager', 'Inspector')));

create function private.sub_me(out org uuid, out sub text)
language sql stable security definer set search_path = '' as $$
  select m.org_id, m.person_id from public.memberships m
  join public.records r on r.org_id = m.org_id and r.collection = 'subs' and r.id = m.person_id and r.deleted_at is null
  where m.user_id = (select auth.uid()) and m.role = 'Subcontractor'
  order by m.created_at limit 1
$$;

-- the list kept to the given ids
create function private.among(list jsonb, ids text[]) returns jsonb language sql immutable set search_path = '' as $$
  select coalesce(jsonb_agg(x), '[]'::jsonb) from jsonb_array_elements_text(coalesce(list, '[]'::jsonb)) x where x = any (ids)
$$;

create function public.sub_workspace() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me record; s jsonb; sites jsonb; crew text[]; out jsonb;
begin
  select * into me from private.sub_me();
  if me.org is null then raise exception 'This account is not linked to a subcontractor'; end if;
  select data -> 'v' into s from public.records where org_id = me.org and collection = 'subs' and id = me.sub;
  sites := coalesce(s -> 'projects', '[]'::jsonb);
  select coalesce(array_agg(id), '{}') into crew from public.records
    where org_id = me.org and collection = 'workers' and deleted_at is null and data -> 'v' ->> 'company' = me.sub;

  select coalesce(jsonb_agg(x), '[]'::jsonb) into out from (
    select private.row_of(r, (r.data -> 'v') - 'prequal') as x from public.records r
      where r.org_id = me.org and r.collection = 'subs' and r.id = me.sub
    union all
    select private.row_of(r, r.data -> 'v') from public.records r
      where r.org_id = me.org and r.collection = 'workers' and r.id = any (crew)
    union all
    select private.row_of(r,
        jsonb_build_object('client', '', 'hours', 0, 'inductionTopics', '[]'::jsonb, 'locations', '[]'::jsonb, 'onSite', '[]'::jsonb)
        || private.only(r.data -> 'v', array['id', 'name', 'address', 'stage', 'status', 'start', 'manager', 'assembly', 'hospital', 'emergencyContact', 'wardens', 'locations', 'closedAt']))
      from public.records r
      where r.org_id = me.org and r.collection = 'projects' and r.deleted_at is null and sites ? r.id
    union all
    select private.row_of(r, (r.data -> 'v') - 'reviews' || jsonb_build_object(
          'required', private.among(r.data -> 'v' -> 'required', crew),
          'signed', private.among(r.data -> 'v' -> 'signed', crew),
          'signatures', coalesce((select jsonb_agg(g) from jsonb_array_elements(coalesce(r.data -> 'v' -> 'signatures', '[]'::jsonb)) g where g ->> 'workerId' = any (crew)), '[]'::jsonb)))
      from public.records r
      where r.org_id = me.org and r.collection = 'swms' and r.deleted_at is null and r.data -> 'v' ->> 'status' = 'Active' and sites ? (r.data -> 'v' ->> 'projectId')
    union all
    select private.row_of(r, r.data -> 'v') from public.records r
      where r.org_id = me.org and r.collection = 'siteRequests' and r.deleted_at is null and r.data -> 'v' ->> 'subId' = me.sub
    union all
    select private.row_of(r, r.data -> 'v') from public.records r
      where r.org_id = me.org and r.collection = 'notices' and r.deleted_at is null and (r.data -> 'v' ->> 'projectId' = 'all' or sites ? (r.data -> 'v' ->> 'projectId'))
    union all
    select private.row_of(r, private.only(r.data -> 'v', array['company', 'warnDays', 'requirements']))
      from public.records r where r.org_id = me.org and r.collection = 'settings' and r.id = '_'
  ) rows;
  return jsonb_build_object('org', me.org, 'company', (select name from public.organisations where id = me.org), 'sub', me.sub, 'rows', out);
end $$;

create function private.sub_log(org uuid, sub text, area text, project text, act text, was text, now_is text) returns void
language plpgsql security definer set search_path = '' as $$
declare who text; entry text := private.new_id('a');
begin
  select coalesce(nullif(r.data -> 'v' ->> 'contact', ''), r.data -> 'v' ->> 'name') || ' (' || (r.data -> 'v' ->> 'name') || ')' into who
    from public.records r where r.org_id = org and r.collection = 'subs' and r.id = sub;
  perform private.prepend(org, 'audit', entry, null, jsonb_build_object(
    'id', entry, 'day', 'Today', 't', to_char(now() at time zone 'Australia/Sydney', 'HH24:MI'), 'who', upper(left(who, 2)), 'name', who,
    'act', act, 'from', was, 'to', now_is, 'area', area, 'projectId', coalesce(project, 'all')));
end $$;

create function public.sub_update(patch jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare me record; clean jsonb;
begin
  select * into me from private.sub_me();
  if me.org is null then raise exception 'This account is not linked to a subcontractor'; end if;
  if length(patch::text) > 4000 then raise exception 'That is too long'; end if;
  clean := private.only(patch, array['name', 'trade', 'contact', 'phone', 'alertPrefs']);
  if clean ? 'name' and trim(coalesce(clean ->> 'name', '')) = '' then raise exception 'A business needs a name'; end if;
  update public.records set data = jsonb_set(data, '{v}', (data -> 'v') || clean) where org_id = me.org and collection = 'subs' and id = me.sub;
end $$;

-- the business's own documents, as a whole list
create function public.sub_save_docs(docs jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare me record; clean jsonb;
begin
  select * into me from private.sub_me();
  if me.org is null then raise exception 'This account is not linked to a subcontractor'; end if;
  if jsonb_typeof(docs) <> 'array' or length(docs::text) > 40000 then raise exception 'That is too long'; end if;
  select coalesce(jsonb_agg(private.only(d, array['id', 'kind', 'expires', 'files'])), '[]'::jsonb) into clean
    from jsonb_array_elements(docs) d where d ->> 'id' is not null and d ->> 'kind' is not null;
  update public.records set data = jsonb_set(data, '{v,docs}', clean) where org_id = me.org and collection = 'subs' and id = me.sub;
  perform private.sub_log(me.org, me.sub, 'Subcontractors', null, 'updated their compliance documents', 'Previous', 'Updated');
end $$;

-- is this worker one of the signed-in business's crew?
create function private.sub_worker(org uuid, sub text, worker text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select data -> 'v' from public.records where org_id = org and collection = 'workers' and id = worker and deleted_at is null and data -> 'v' ->> 'company' = sub
$$;

create function public.sub_sign_swms(swms text, worker text, path text) returns void
language plpgsql security definer set search_path = '' as $$
declare me record; w jsonb; r public.records; v jsonb; who text;
begin
  select * into me from private.sub_me();
  if me.org is null then raise exception 'This account is not linked to a subcontractor'; end if;
  w := private.sub_worker(me.org, me.sub, worker);
  if w is null then raise exception 'That person is not in your crew'; end if;
  if not private.good_path(path) then raise exception 'That signature could not be read'; end if;
  select * into r from public.records where org_id = me.org and collection = 'swms' and id = swms and deleted_at is null for update;
  v := r.data -> 'v';
  if r.id is null or v ->> 'status' <> 'Active' or not (coalesce(v -> 'required', '[]'::jsonb) ? worker) then
    raise exception 'They have not been added to this SWMS';
  end if;
  if coalesce(v -> 'signed', '[]'::jsonb) ? worker then return; end if;
  select coalesce(nullif(data -> 'v' ->> 'contact', ''), data -> 'v' ->> 'name') into who from public.records where org_id = me.org and collection = 'subs' and id = me.sub;
  v := v || jsonb_build_object(
    'signed', coalesce(v -> 'signed', '[]'::jsonb) || to_jsonb(worker),
    'signatures', coalesce(v -> 'signatures', '[]'::jsonb) || jsonb_build_array(jsonb_build_object('workerId', worker, 'name', w ->> 'name',
      'at', to_char(now() at time zone 'Australia/Sydney', 'YYYY-MM-DD HH24:MI'), 'version', v -> 'version', 'method', 'drawn', 'path', path, 'by', who)));
  update public.records set data = jsonb_set(data, '{v}', v) where org_id = me.org and collection = 'swms' and id = swms;
  perform private.sub_log(me.org, me.sub, 'SWMS', r.project_id, 'signed ' || coalesce(v ->> 'title', 'a SWMS') || ' for ' || (w ->> 'name'), 'Unsigned', 'Signed');
end $$;

create function public.sub_add_worker(id text, person jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare me record; clean jsonb;
begin
  select * into me from private.sub_me();
  if me.org is null then raise exception 'This account is not linked to a subcontractor'; end if;
  if id !~ '^w-[a-z0-9]{3,40}$' or length(person::text) > 4000 or trim(coalesce(person ->> 'name', '')) = '' then raise exception 'That person could not be added'; end if;
  if (select count(*) from public.records x where x.org_id = me.org and x.collection = 'workers' and x.data -> 'v' ->> 'company' = me.sub) >= 200 then
    raise exception 'Your crew is full. Ask the builder';
  end if;
  -- on no site until the builder approves them
  clean := private.only(person, array['name', 'role', 'phone', 'email', 'onboarding'])
    || jsonb_build_object('id', id, 'company', me.sub, 'projects', '[]'::jsonb, 'inducted', '[]'::jsonb, 'tickets', '[]'::jsonb);
  insert into public.records (org_id, collection, id, data) values (me.org, 'workers', id,
    jsonb_build_object('v', clean, 'n', coalesce((select max((x.data ->> 'n')::numeric) from public.records x where x.org_id = me.org and x.collection = 'workers'), 0) + 1));
  perform private.sub_log(me.org, me.sub, 'People', null, 'added ' || (person ->> 'name') || ' to the workforce', 'No record', 'Added');
end $$;

create function public.sub_add_tickets(worker text, tickets jsonb, role text default null, role_options jsonb default null, finished boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare me record; w jsonb; added jsonb; stamp text;
begin
  select * into me from private.sub_me();
  if me.org is null then raise exception 'This account is not linked to a subcontractor'; end if;
  w := private.sub_worker(me.org, me.sub, worker);
  if w is null then raise exception 'That person is not in your crew'; end if;
  if jsonb_typeof(coalesce(tickets, '[]'::jsonb)) <> 'array' or length(coalesce(tickets::text, '')) > 40000
     or length(coalesce(role, '')) > 100 or length(coalesce(role_options::text, '')) > 2000 then
    raise exception 'That is too long';
  end if;
  select coalesce(jsonb_agg(private.only(t, array['id', 'kind', 'number', 'expires', 'files', 'classes', 'state', 'assessmentDate', 'supervisor'])
      || jsonb_build_object('status', case when coalesce(t ->> 'status', 'current') = 'current' then 'pending_verification' else t ->> 'status' end)), '[]'::jsonb) into added
    from jsonb_array_elements(coalesce(tickets, '[]'::jsonb)) t
    where t ->> 'id' is not null and t ->> 'kind' is not null
      and not exists (select 1 from jsonb_array_elements(coalesce(w -> 'tickets', '[]'::jsonb)) o where o ->> 'id' = t ->> 'id');
  w := w || jsonb_build_object('tickets', coalesce((select jsonb_agg(o) from jsonb_array_elements(coalesce(w -> 'tickets', '[]'::jsonb)) o
      where not exists (select 1 from jsonb_array_elements(added) a where a ->> 'kind' = o ->> 'kind')), '[]'::jsonb) || added);
  if coalesce(trim(role), '') <> '' then w := w || jsonb_build_object('role', trim(role)); end if;
  if role_options is not null then w := w || jsonb_build_object('roleOptions', role_options); end if;
  if finished then
    stamp := to_char(now() at time zone 'Australia/Sydney', 'YYYY-MM-DD HH24:MI');
    w := w || jsonb_build_object('onboarding', jsonb_build_object('addedBy', 'On file', 'addedAt', stamp) || coalesce(w -> 'onboarding', '{}'::jsonb)
      || jsonb_build_object('completedAt', stamp, 'completedBy', 'Their employer'));
  end if;
  update public.records set data = jsonb_set(data, '{v}', w) where org_id = me.org and collection = 'workers' and id = worker;
  perform private.sub_log(me.org, me.sub, 'People', null, 'updated the tickets of ' || (w ->> 'name'), 'Previous', 'Updated');
end $$;

create function public.sub_request_site(id text, worker text, project text) returns void
language plpgsql security definer set search_path = '' as $$
declare me record; w jsonb;
begin
  select * into me from private.sub_me();
  if me.org is null then raise exception 'This account is not linked to a subcontractor'; end if;
  w := private.sub_worker(me.org, me.sub, worker);
  if w is null or id !~ '^sr-[a-z0-9]{3,40}$' then raise exception 'That person is not in your crew'; end if;
  if not exists (select 1 from public.records r where r.org_id = me.org and r.collection = 'subs' and r.id = me.sub and coalesce(r.data -> 'v' -> 'projects', '[]'::jsonb) ? project) then
    raise exception 'You are not on that project';
  end if;
  if coalesce(w -> 'projects', '[]'::jsonb) ? project or exists (select 1 from public.records r where r.org_id = me.org and r.collection = 'siteRequests'
      and r.data -> 'v' ->> 'workerId' = worker and r.data -> 'v' ->> 'projectId' = project and r.data -> 'v' ->> 'status' = 'Pending') then return; end if;
  perform private.prepend(me.org, 'siteRequests', id, project, jsonb_build_object('id', id, 'projectId', project, 'workerId', worker, 'subId', me.sub,
    'requestedAt', to_char(now() at time zone 'Australia/Sydney', 'YYYY-MM-DD HH24:MI'), 'status', 'Pending'));
  perform private.sub_log(me.org, me.sub, 'People', project, 'asked for ' || (w ->> 'name') || ' to be allowed on site', 'Not allocated', 'Requested');
end $$;

create function public.sub_cancel_request(id text) returns void
language plpgsql security definer set search_path = '' as $$
declare me record;
begin
  select * into me from private.sub_me();
  if me.org is null then raise exception 'This account is not linked to a subcontractor'; end if;
  update public.records r set data = jsonb_set(r.data, '{v,status}', '"Cancelled"')
    where r.org_id = me.org and r.collection = 'siteRequests' and r.id = sub_cancel_request.id
      and r.data -> 'v' ->> 'subId' = me.sub and r.data -> 'v' ->> 'status' = 'Pending';
end $$;

revoke all on function private.sub_me(), private.among(jsonb, text[]), private.sub_log(uuid, text, text, text, text, text, text), private.sub_worker(uuid, text, text) from public, anon, authenticated;
revoke all on function public.sub_workspace(), public.sub_update(jsonb), public.sub_save_docs(jsonb), public.sub_sign_swms(text, text, text),
  public.sub_add_worker(text, jsonb), public.sub_add_tickets(text, jsonb, text, jsonb, boolean), public.sub_request_site(text, text, text), public.sub_cancel_request(text) from public, anon;
grant execute on function public.sub_workspace(), public.sub_update(jsonb), public.sub_save_docs(jsonb), public.sub_sign_swms(text, text, text),
  public.sub_add_worker(text, jsonb), public.sub_add_tickets(text, jsonb, text, jsonb, boolean), public.sub_request_site(text, text, text), public.sub_cancel_request(text) to authenticated;

-- files: a subcontractor adds to the folder, and reads back what they added or what is on their business or crew
create function private.sub_in(org uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.sub_me() m where m.org = sub_in.org)
$$;
create function private.sub_file(path text, owner text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.sub_me() m
    where m.org = private.file_org(path) and (owner = (select auth.uid())::text or exists (
      select 1 from public.records r where r.org_id = m.org and strpos(r.data::text, '"' || split_part(path, '/', 2) || '"') > 0
        and ((r.collection = 'subs' and r.id = m.sub) or (r.collection = 'workers' and r.data -> 'v' ->> 'company' = m.sub)))))
$$;
revoke all on function private.sub_in(uuid), private.sub_file(text, text) from public, anon;
grant execute on function private.sub_in(uuid), private.sub_file(text, text) to authenticated;
create policy "subcontractor files: read own" on storage.objects for select to authenticated
  using (bucket_id = 'files' and private.sub_file(name, owner_id));
create policy "subcontractor files: add" on storage.objects for insert to authenticated
  with check (bucket_id = 'files' and private.sub_in(private.file_org(name)));

-- Reading a file is allowed by it being on your own record, so a worker or subcontractor must not be able to
-- put someone else's file there. Checked on every write, whichever function makes it.
create function private.no_borrowed_files() returns trigger language plpgsql security definer set search_path = '' as $$
declare me text := (select auth.uid())::text; before text := '';
begin
  if not exists (select 1 from public.memberships m where m.org_id = new.org_id and m.user_id = (select auth.uid()) and m.role in ('Worker', 'Subcontractor')) then
    return new;
  end if;
  if tg_op = 'UPDATE' then before := old.data::text; end if;
  if exists (select 1 from storage.objects o
      where o.bucket_id = 'files' and o.name like new.org_id::text || '/%' and coalesce(o.owner_id, '') <> me
        and strpos(new.data::text, '"' || split_part(o.name, '/', 2) || '"') > 0
        and strpos(before, '"' || split_part(o.name, '/', 2) || '"') = 0) then
    raise exception 'That file is not yours to attach';
  end if;
  return new;
end $$;
revoke all on function private.no_borrowed_files() from public, anon, authenticated;
create trigger records_no_borrowed_files before insert or update on public.records
  for each row execute function private.no_borrowed_files();
