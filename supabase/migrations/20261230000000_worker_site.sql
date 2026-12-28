-- What a signed-in worker can do on site: read and sign their SWMS, check in and out, do a site induction, add their
-- cards, write notes and add photos. As before they have no access to the records table; each action has one function
-- that only ever touches their own part.

-- put a new item at the front of a list the app keeps newest first
create function private.prepend(org uuid, coll text, item_id text, project text, v jsonb) returns void
language sql security definer set search_path = '' as $$
  insert into public.records (org_id, collection, id, project_id, data)
  values (org, coll, item_id, project, jsonb_build_object('v', v, 'n',
    coalesce((select min((r.data ->> 'n')::numeric) from public.records r where r.org_id = org and r.collection = coll), 1) - 1))
$$;

create function private.new_id(prefix text) returns text language sql volatile set search_path = '' as $$
  select prefix || '-' || replace(gen_random_uuid()::text, '-', '')
$$;

create function private.zone_or_sydney(zone text) returns text language sql stable set search_path = '' as $$
  select case when exists (select 1 from pg_catalog.pg_timezone_names where name = zone) then zone else 'Australia/Sydney' end
$$;

-- the worker's line on the company's audit log, as the app shows it
create function private.worker_log(org uuid, person text, area text, project text, act text, was text, now_is text, zone text) returns void
language plpgsql security definer set search_path = '' as $$
declare who text; entry text := private.new_id('a');
begin
  select r.data -> 'v' ->> 'name' into who from public.records r where r.org_id = org and r.collection = 'workers' and r.id = person;
  perform private.prepend(org, 'audit', entry, null, jsonb_build_object(
    'id', entry, 'day', 'Today', 't', to_char(now() at time zone zone, 'HH24:MI'),
    'who', upper(left(split_part(who, ' ', 1), 1) || left(split_part(who, ' ', 2), 1)), 'name', who,
    'act', act, 'from', was, 'to', now_is, 'area', area, 'projectId', coalesce(project, 'all')));
end $$;

-- one row of the worker's view
create function private.row_of(r public.records, v jsonb) returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('collection', r.collection, 'id', r.id, 'project_id', r.project_id, 'version', r.version,
    'data', jsonb_strip_nulls(jsonb_build_object('n', r.data -> 'n')) || jsonb_build_object('v', v))
$$;

create or replace function public.worker_workspace() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me record; w jsonb; sites jsonb; company_id text; out jsonb;
begin
  select * into me from private.worker_me();
  if me.org is null then raise exception 'This account is not linked to a worker'; end if;
  select data -> 'v' into w from public.records where org_id = me.org and collection = 'workers' and id = me.person;
  sites := coalesce(w -> 'projects', '[]'::jsonb);
  company_id := coalesce(w ->> 'company', 'own');

  select coalesce(jsonb_agg(x), '[]'::jsonb) into out from (
    select private.row_of(r, r.data -> 'v') as x from public.records r
      where r.org_id = me.org and r.collection = 'workers' and r.id = me.person
    union all
    select private.row_of(r,
        jsonb_build_object('client', '', 'hours', 0, 'inductionTopics', '[]'::jsonb, 'locations', '[]'::jsonb)
        || private.only(r.data -> 'v', array['id', 'name', 'address', 'stage', 'status', 'start', 'manager', 'assembly', 'hospital', 'emergencyContact', 'wardens', 'locations', 'inductionTopics', 'closedAt'])
        || jsonb_build_object('onSite', private.mine(r.data -> 'v' -> 'onSite', me.person),
             'details', private.only(coalesce(r.data -> 'v' -> 'details', '{}'::jsonb), array['perimeter'])))
      from public.records r
      where r.org_id = me.org and r.collection = 'projects' and r.deleted_at is null and sites ? r.id
    union all
    select private.row_of(r,
        jsonb_build_object('contact', '', 'phone', '', 'projects', '[]'::jsonb, 'approved', true, 'docs', '[]'::jsonb)
        || private.only(r.data -> 'v', array['id', 'name', 'trade', 'approved']))
      from public.records r
      where r.org_id = me.org and r.collection = 'subs' and r.deleted_at is null and r.id = company_id
    union all
    select private.row_of(r, private.only(r.data -> 'v', array['id', 'projectId', 'kind', 'topic', 'date', 'time', 'presenter', 'notes', 'status'])
        || jsonb_build_object(
          'expected', private.mine(r.data -> 'v' -> 'expected', me.person),
          'attended', private.mine(r.data -> 'v' -> 'attended', me.person),
          'sentTo', private.mine(r.data -> 'v' -> 'sentTo', me.person),
          'signatures', coalesce((select jsonb_agg(s) from jsonb_array_elements(coalesce(r.data -> 'v' -> 'signatures', '[]'::jsonb)) s where s ->> 'workerId' = me.person), '[]'::jsonb)))
      from public.records r
      where r.org_id = me.org and r.collection = 'talks' and r.deleted_at is null
        and (coalesce(r.data -> 'v' -> 'sentTo', '[]'::jsonb) ? me.person or coalesce(r.data -> 'v' -> 'expected', '[]'::jsonb) ? me.person)
    union all
    select private.row_of(r, (r.data -> 'v') - 'reviews'
        || jsonb_build_object(
          'required', private.mine(r.data -> 'v' -> 'required', me.person),
          'signed', private.mine(r.data -> 'v' -> 'signed', me.person),
          'signatures', coalesce((select jsonb_agg(s) from jsonb_array_elements(coalesce(r.data -> 'v' -> 'signatures', '[]'::jsonb)) s where s ->> 'workerId' = me.person), '[]'::jsonb)))
      from public.records r
      where r.org_id = me.org and r.collection = 'swms' and r.deleted_at is null
        and r.data -> 'v' ->> 'status' = 'Active' and coalesce(r.data -> 'v' -> 'required', '[]'::jsonb) ? me.person
    union all
    select private.row_of(r, r.data -> 'v') from public.records r
      where r.org_id = me.org and r.collection in ('gateLog', 'inductions') and r.deleted_at is null
        and r.data -> 'v' ->> 'workerId' = me.person
    union all
    select private.row_of(r, private.only(r.data -> 'v', array['id', 'projectId', 'versions'])
        || jsonb_build_object('draft', coalesce(r.data -> 'v' -> 'versions' -> -1 -> 'content', '{}'::jsonb)))
      from public.records r
      where r.org_id = me.org and r.collection = 'siteInductions' and r.deleted_at is null and sites ? (r.data -> 'v' ->> 'projectId')
    union all
    select private.row_of(r, jsonb_build_object('swms', '[]'::jsonb, 'chemicals', '[]'::jsonb, 'noChemicals', false, 'plantLater', false)
        || private.only(r.data -> 'v', array['id', 'subId', 'projectId', 'status']))
      from public.records r
      where r.org_id = me.org and r.collection = 'siteOnboardings' and r.deleted_at is null and r.data -> 'v' ->> 'subId' = company_id
    union all
    select private.row_of(r, r.data -> 'v') from public.records r
      where r.org_id = me.org and r.collection in ('siteNotes', 'sitePhotos') and r.deleted_at is null and r.created_by = (select auth.uid())
    union all
    select private.row_of(r, private.only(r.data -> 'v', array['company', 'warnDays', 'requirements'])
        || jsonb_build_object('signatures', private.only(coalesce(r.data -> 'v' -> 'signatures', '{}'::jsonb), array[me.person])))
      from public.records r
      where r.org_id = me.org and r.collection = 'settings' and r.id = '_'
  ) rows;
  return jsonb_build_object('org', me.org, 'company', (select name from public.organisations where id = me.org), 'person', me.person, 'rows', out);
end $$;

create function public.worker_sign_swms(swms text, path text, zone text default 'Australia/Sydney') returns void
language plpgsql security definer set search_path = '' as $$
declare me record; r public.records; v jsonb; sig jsonb; tz text := private.zone_or_sydney(zone);
begin
  select * into me from private.worker_me();
  if me.org is null then raise exception 'This account is not linked to a worker'; end if;
  if not private.good_path(path) then raise exception 'That signature could not be read'; end if;
  select * into r from public.records where org_id = me.org and collection = 'swms' and id = swms and deleted_at is null for update;
  v := r.data -> 'v';
  if r.id is null or v ->> 'status' <> 'Active' or not (coalesce(v -> 'required', '[]'::jsonb) ? me.person) then
    raise exception 'You have not been added to this SWMS';
  end if;
  if coalesce(v -> 'signed', '[]'::jsonb) ? me.person then return; end if;
  sig := jsonb_build_object('workerId', me.person,
    'name', (select data -> 'v' ->> 'name' from public.records where org_id = me.org and collection = 'workers' and id = me.person),
    'at', to_char(now() at time zone tz, 'YYYY-MM-DD HH24:MI'), 'version', v -> 'version', 'method', 'drawn', 'path', path);
  v := v || jsonb_build_object(
    'signed', coalesce(v -> 'signed', '[]'::jsonb) || to_jsonb(me.person),
    'signatures', coalesce((select jsonb_agg(s) from jsonb_array_elements(coalesce(v -> 'signatures', '[]'::jsonb)) s
        where not (s ->> 'workerId' = me.person and s -> 'version' = v -> 'version')), '[]'::jsonb) || jsonb_build_array(sig));
  update public.records set data = jsonb_set(data, '{v}', v) where org_id = me.org and collection = 'swms' and id = swms;
  perform private.worker_log(me.org, me.person, 'SWMS', r.project_id, 'signed ' || coalesce(v ->> 'title', 'a SWMS'), 'Unsigned', 'Signed', tz);
end $$;

-- is a point inside the drawn boundary, or within the phone's own error (up to 25 m) of its edge?
create function private.on_site(perimeter jsonb, lat double precision, lng double precision, accuracy double precision) returns boolean
language plpgsql immutable set search_path = '' as $$
declare
  n int := coalesce(jsonb_array_length(perimeter), 0); i int; j int; inside boolean := false; nearest double precision := 'infinity';
  ax double precision; ay double precision; bx double precision; by_ double precision; t double precision; len double precision;
  k constant double precision := 111320;
begin
  if n < 3 then return false; end if;
  j := n - 1;
  for i in 0 .. n - 1 loop
    ax := ((perimeter -> i ->> 'lng')::float8 - lng) * k * cos(radians(lat)); ay := ((perimeter -> i ->> 'lat')::float8 - lat) * k;
    bx := ((perimeter -> j ->> 'lng')::float8 - lng) * k * cos(radians(lat)); by_ := ((perimeter -> j ->> 'lat')::float8 - lat) * k;
    if (ay > 0) <> (by_ > 0) then
      if ax + ((0 - ay) / (by_ - ay)) * (bx - ax) > 0 then inside := not inside; end if;
    end if;
    len := (bx - ax) ^ 2 + (by_ - ay) ^ 2;
    t := case when len = 0 then 0 else greatest(0, least(1, -(ax * (bx - ax) + ay * (by_ - ay)) / len)) end;
    nearest := least(nearest, sqrt((ax + t * (bx - ax)) ^ 2 + (ay + t * (by_ - ay)) ^ 2));
    j := i;
  end loop;
  return inside or nearest <= least(accuracy, 25);
end $$;

-- Checking in needs the site to be theirs, the phone to be on it, a current induction and a white card that was not
-- rejected. The app also checks the company's other requirements before offering the button. Leaving is never blocked.
create function public.worker_gate(project text, kind text, lat double precision default null, lng double precision default null,
  accuracy double precision default null, outside integer default null, zone text default 'Australia/Sydney') returns void
language plpgsql security definer set search_path = '' as $$
declare
  me record; w jsonb; p public.records; here boolean; entry text := private.new_id('g'); tz text := private.zone_or_sydney(zone);
begin
  select * into me from private.worker_me();
  if me.org is null then raise exception 'This account is not linked to a worker'; end if;
  if kind not in ('on', 'off') then raise exception 'Unknown check in'; end if;
  select data -> 'v' into w from public.records where org_id = me.org and collection = 'workers' and id = me.person;
  select * into p from public.records where org_id = me.org and collection = 'projects' and id = project and deleted_at is null for update;
  if p.id is null or not (coalesce(w -> 'projects', '[]'::jsonb) ? project) then raise exception 'You are not allocated to this site'; end if;
  here := coalesce(p.data -> 'v' -> 'onSite', '[]'::jsonb) ? me.person;
  if (kind = 'on') = here then return; end if;
  if kind = 'on' then
    if lat is null or lng is null or accuracy is null or accuracy > 100
       or not private.on_site(p.data -> 'v' -> 'details' -> 'perimeter', lat, lng, accuracy) then
      raise exception 'You are not inside the site boundary';
    end if;
    if not (coalesce(w -> 'inducted', '[]'::jsonb) ? project) then raise exception 'You need a site induction first'; end if;
    if not exists (select 1 from jsonb_array_elements(coalesce(w -> 'tickets', '[]'::jsonb)) t
        where t ->> 'kind' like 'General construction induction%' and coalesce(t ->> 'status', '') <> 'rejected') then
      raise exception 'Your white card is not on file';
    end if;
  end if;
  update public.records set data = jsonb_set(data, '{v,onSite}', case when kind = 'on'
      then coalesce(data -> 'v' -> 'onSite', '[]'::jsonb) || to_jsonb(me.person)
      else coalesce(data -> 'v' -> 'onSite', '[]'::jsonb) - me.person end)
    where org_id = me.org and collection = 'projects' and id = project;
  perform private.prepend(me.org, 'gateLog', entry, project, jsonb_strip_nulls(jsonb_build_object(
    'id', entry, 'projectId', project, 'workerId', me.person, 'kind', kind, 'at', to_char(now() at time zone tz, 'YYYY-MM-DD HH24:MI'),
    'by', 'location', 'outside', case when kind = 'off' then outside end)));
  perform private.worker_log(me.org, me.person, 'People', project,
    case when kind = 'on' then 'checked in at ' else 'checked out of ' end || coalesce(p.data -> 'v' ->> 'name', 'a project'),
    case when kind = 'on' then 'Off site' else 'On site' end, case when kind = 'on' then 'On site' else 'Off site' end, tz);
end $$;

create function public.worker_induct(project text, signed_as text, score integer default null, answers jsonb default null, zone text default 'Australia/Sydney') returns void
language plpgsql security definer set search_path = '' as $$
declare
  me record; w jsonb; live jsonb; entry text := private.new_id('ind'); tz text := private.zone_or_sydney(zone); site text;
begin
  select * into me from private.worker_me();
  if me.org is null then raise exception 'This account is not linked to a worker'; end if;
  select data -> 'v' into w from public.records where org_id = me.org and collection = 'workers' and id = me.person for update;
  if not (coalesce(w -> 'projects', '[]'::jsonb) ? project) then raise exception 'You are not allocated to this site'; end if;
  select data -> 'v' -> 'versions' -> -1 into live from public.records
    where org_id = me.org and collection = 'siteInductions' and data -> 'v' ->> 'projectId' = project and deleted_at is null limit 1;
  if live is null then raise exception 'This site has no induction yet'; end if;
  if length(trim(coalesce(signed_as, ''))) not between 2 and 200 or length(coalesce(answers::text, '')) > 8000 then
    raise exception 'Type your name to sign';
  end if;
  if coalesce(jsonb_array_length(live -> 'content' -> 'questions'), 0) > 0 and coalesce(score, -1) < coalesce((live -> 'content' ->> 'passMark')::int, 80) then
    raise exception 'That did not reach the pass mark';
  end if;
  perform private.prepend(me.org, 'inductions', entry, project, jsonb_strip_nulls(jsonb_build_object(
    'id', entry, 'projectId', project, 'workerId', me.person, 'by', w ->> 'name', 'signedAs', trim(signed_as), 'mode', 'self',
    'date', to_char(now() at time zone tz, 'YYYY-MM-DD'), 'version', live -> 'version',
    'topics', coalesce(jsonb_array_length(live -> 'content' -> 'slides'), 0), 'score', score, 'detailAnswers', answers)));
  if not (coalesce(w -> 'inducted', '[]'::jsonb) ? project) then
    update public.records set data = jsonb_set(data, '{v,inducted}', coalesce(data -> 'v' -> 'inducted', '[]'::jsonb) || to_jsonb(project))
      where org_id = me.org and collection = 'workers' and id = me.person;
  end if;
  select data -> 'v' ->> 'name' into site from public.records where org_id = me.org and collection = 'projects' and id = project;
  perform private.worker_log(me.org, me.person, 'Inductions', project, 'completed the induction for ' || coalesce(site, 'a project'), 'Not inducted', 'Signed', tz);
end $$;

-- A worker adds cards. They cannot change or remove one already on file, and anything saying it has been checked is
-- dropped: only the builder checks a card.
create function public.worker_add_tickets(tickets jsonb, role text default null, role_options jsonb default null, finished boolean default false, zone text default 'Australia/Sydney') returns void
language plpgsql security definer set search_path = '' as $$
declare
  me record; w jsonb; added jsonb; tz text := private.zone_or_sydney(zone); stamp text;
begin
  select * into me from private.worker_me();
  if me.org is null then raise exception 'This account is not linked to a worker'; end if;
  if jsonb_typeof(coalesce(tickets, '[]'::jsonb)) <> 'array' or length(coalesce(tickets::text, '')) > 40000
     or length(coalesce(role, '')) > 100 or length(coalesce(role_options::text, '')) > 2000 then
    raise exception 'That is too long';
  end if;
  select data -> 'v' into w from public.records where org_id = me.org and collection = 'workers' and id = me.person for update;
  select coalesce(jsonb_agg(private.only(t, array['id', 'kind', 'number', 'expires', 'files', 'classes', 'state', 'assessmentDate', 'supervisor'])
      || jsonb_build_object('status', case when coalesce(t ->> 'status', 'current') = 'current' then 'pending_verification' else t ->> 'status' end)), '[]'::jsonb) into added
    from jsonb_array_elements(coalesce(tickets, '[]'::jsonb)) t
    where t ->> 'id' is not null and t ->> 'kind' is not null
      and not exists (select 1 from jsonb_array_elements(coalesce(w -> 'tickets', '[]'::jsonb)) o where o ->> 'id' = t ->> 'id');
  -- a new card takes the place of one of the same kind, as when the builder adds it
  w := w || jsonb_build_object('tickets', coalesce((select jsonb_agg(o) from jsonb_array_elements(coalesce(w -> 'tickets', '[]'::jsonb)) o
      where not exists (select 1 from jsonb_array_elements(added) a where a ->> 'kind' = o ->> 'kind')), '[]'::jsonb) || added);
  if coalesce(trim(role), '') <> '' then w := w || jsonb_build_object('role', trim(role)); end if;
  if role_options is not null then w := w || jsonb_build_object('roleOptions', role_options); end if;
  if finished then
    stamp := to_char(now() at time zone tz, 'YYYY-MM-DD HH24:MI');
    w := w || jsonb_build_object('onboarding', jsonb_build_object('addedBy', 'On file', 'addedAt', stamp) || coalesce(w -> 'onboarding', '{}'::jsonb)
      || jsonb_build_object('completedAt', stamp, 'completedBy', w ->> 'name'));
  end if;
  update public.records set data = jsonb_set(data, '{v}', w) where org_id = me.org and collection = 'workers' and id = me.person;
  if jsonb_array_length(added) > 0 or finished then
    perform private.worker_log(me.org, me.person, 'People', null, case when finished then 'completed their onboarding' else 'added a ticket' end, 'Details needed', 'On file', tz);
  end if;
end $$;

create function public.worker_add_note(project text, note text, files jsonb default null, zone text default 'Australia/Sydney') returns void
language plpgsql security definer set search_path = '' as $$
declare me record; w jsonb; entry text := private.new_id('n'); tz text := private.zone_or_sydney(zone);
begin
  select * into me from private.worker_me();
  if me.org is null then raise exception 'This account is not linked to a worker'; end if;
  select data -> 'v' into w from public.records where org_id = me.org and collection = 'workers' and id = me.person;
  if not (coalesce(w -> 'projects', '[]'::jsonb) ? project) then raise exception 'You are not allocated to this site'; end if;
  if length(coalesce(note, '')) > 4000 or length(coalesce(files::text, '')) > 8000 then raise exception 'That is too long'; end if;
  if coalesce(trim(note), '') = '' and coalesce(jsonb_array_length(files), 0) = 0 then return; end if;
  perform private.prepend(me.org, 'siteNotes', entry, project, jsonb_strip_nulls(jsonb_build_object(
    'id', entry, 'projectId', project, 'text', coalesce(trim(note), ''), 'files', files,
    'at', to_char(now() at time zone tz, 'YYYY-MM-DD"T"HH24:MI'), 'by', w ->> 'name')));
  perform private.worker_log(me.org, me.person, 'Projects', project, 'wrote a site note', 'No note', 'Added', tz);
end $$;

create function public.worker_add_photo(project text, photo jsonb, zone text default 'Australia/Sydney') returns void
language plpgsql security definer set search_path = '' as $$
declare me record; w jsonb; entry text := private.new_id('ph'); tz text := private.zone_or_sydney(zone);
begin
  select * into me from private.worker_me();
  if me.org is null then raise exception 'This account is not linked to a worker'; end if;
  select data -> 'v' into w from public.records where org_id = me.org and collection = 'workers' and id = me.person;
  if not (coalesce(w -> 'projects', '[]'::jsonb) ? project) then raise exception 'You are not allocated to this site'; end if;
  if jsonb_typeof(photo -> 'file') <> 'object' or length(photo::text) > 4000 then raise exception 'That photo could not be read'; end if;
  perform private.prepend(me.org, 'sitePhotos', entry, project, private.only(photo, array['file', 'tag', 'location', 'caption'])
    || jsonb_build_object('id', entry, 'projectId', project, 'at', to_char(now() at time zone tz, 'YYYY-MM-DD"T"HH24:MI'), 'by', w ->> 'name'));
  perform private.worker_log(me.org, me.person, 'Photos', project, 'added a photo', 'No photo', 'Added', tz);
end $$;

revoke all on function private.prepend(uuid, text, text, text, jsonb), private.new_id(text), private.zone_or_sydney(text),
  private.worker_log(uuid, text, text, text, text, text, text, text), private.row_of(public.records, jsonb),
  private.on_site(jsonb, double precision, double precision, double precision) from public, anon, authenticated;
revoke all on function public.worker_sign_swms(text, text, text), public.worker_gate(text, text, double precision, double precision, double precision, integer, text),
  public.worker_induct(text, text, integer, jsonb, text), public.worker_add_tickets(jsonb, text, jsonb, boolean, text),
  public.worker_add_note(text, text, jsonb, text), public.worker_add_photo(text, jsonb, text) from public, anon;
grant execute on function public.worker_sign_swms(text, text, text), public.worker_gate(text, text, double precision, double precision, double precision, integer, text),
  public.worker_induct(text, text, integer, jsonb, text), public.worker_add_tickets(jsonb, text, jsonb, boolean, text),
  public.worker_add_note(text, text, jsonb, text), public.worker_add_photo(text, jsonb, text) to authenticated;

-- files: a worker adds to their company's folder, and reads back only what they added or what is on their own record
create function private.worker_in(org uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.worker_me() m where m.org = worker_in.org)
$$;
create function private.worker_file(path text, owner text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.worker_me() m
    join public.records r on r.org_id = m.org and r.collection = 'workers' and r.id = m.person
    where m.org = private.file_org(path) and (owner = (select auth.uid())::text or strpos(r.data::text, '"' || split_part(path, '/', 2) || '"') > 0))
$$;
revoke all on function private.worker_in(uuid), private.worker_file(text, text) from public, anon;
grant execute on function private.worker_in(uuid), private.worker_file(text, text) to authenticated;
create policy "worker files: read own" on storage.objects for select to authenticated
  using (bucket_id = 'files' and private.worker_file(name, owner_id));
create policy "worker files: add" on storage.objects for insert to authenticated
  with check (bucket_id = 'files' and private.worker_in(private.file_org(name)));
