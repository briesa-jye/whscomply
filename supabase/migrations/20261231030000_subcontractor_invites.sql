-- A subcontractor sees the builder's invitations to projects and answers them, and keeps their crew's contact details.
create or replace function public.sub_workspace() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me record; s jsonb; sites jsonb; asked jsonb; crew text[]; out jsonb;
begin
  select * into me from private.sub_me();
  if me.org is null then raise exception 'This account is not linked to a subcontractor'; end if;
  select data -> 'v' into s from public.records where org_id = me.org and collection = 'subs' and id = me.sub;
  sites := coalesce(s -> 'projects', '[]'::jsonb);
  -- projects they have been invited to but not answered: enough to say which
  select coalesce(jsonb_agg(data -> 'v' ->> 'projectId'), '[]'::jsonb) into asked from public.records
    where org_id = me.org and collection = 'invites' and deleted_at is null and data -> 'v' ->> 'subId' = me.sub and data -> 'v' ->> 'status' = 'Pending';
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
    select private.row_of(r,
        jsonb_build_object('client', '', 'hours', 0, 'inductionTopics', '[]'::jsonb, 'onSite', '[]'::jsonb)
        || private.only(r.data -> 'v', array['id', 'name', 'address', 'stage', 'status', 'start']))
      from public.records r
      where r.org_id = me.org and r.collection = 'projects' and r.deleted_at is null and asked ? r.id and not sites ? r.id
    union all
    select private.row_of(r, r.data -> 'v') from public.records r
      where r.org_id = me.org and r.collection = 'invites' and r.deleted_at is null and r.data -> 'v' ->> 'subId' = me.sub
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

create function public.sub_respond_invite(id text, accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare me record; r public.records; project text;
begin
  select * into me from private.sub_me();
  if me.org is null then raise exception 'This account is not linked to a subcontractor'; end if;
  select * into r from public.records x where x.org_id = me.org and x.collection = 'invites' and x.id = sub_respond_invite.id
    and x.deleted_at is null and x.data -> 'v' ->> 'subId' = me.sub for update;
  if r.id is null or r.data -> 'v' ->> 'status' <> 'Pending' then raise exception 'That invitation is no longer open'; end if;
  project := r.data -> 'v' ->> 'projectId';
  update public.records x set data = jsonb_set(x.data, '{v,status}', to_jsonb(case when accept then 'Accepted' else 'Declined' end))
    where x.org_id = me.org and x.collection = 'invites' and x.id = sub_respond_invite.id;
  if accept then
    update public.records x set data = jsonb_set(x.data, '{v,projects}', coalesce(x.data -> 'v' -> 'projects', '[]'::jsonb) || to_jsonb(project))
      where x.org_id = me.org and x.collection = 'subs' and x.id = me.sub and not coalesce(x.data -> 'v' -> 'projects', '[]'::jsonb) ? project;
  end if;
  perform private.sub_log(me.org, me.sub, 'People', project, case when accept then 'accepted' else 'declined' end || ' the invitation to the project',
    'Invited', case when accept then 'On the project' else 'Declined' end);
end $$;

create function public.sub_worker_contact(worker text, phone text, email text) returns void
language plpgsql security definer set search_path = '' as $$
declare me record;
begin
  select * into me from private.sub_me();
  if me.org is null then raise exception 'This account is not linked to a subcontractor'; end if;
  if private.sub_worker(me.org, me.sub, worker) is null then raise exception 'That person is not in your crew'; end if;
  if length(coalesce(phone, '')) > 60 or length(coalesce(email, '')) > 200 then raise exception 'That is too long'; end if;
  update public.records r set data = jsonb_set(r.data, '{v}', (r.data -> 'v') || jsonb_build_object('phone', coalesce(phone, ''), 'email', coalesce(email, '')))
    where r.org_id = me.org and r.collection = 'workers' and r.id = worker;
end $$;

revoke all on function public.sub_respond_invite(text, boolean), public.sub_worker_contact(text, text, text) from public, anon;
grant execute on function public.sub_respond_invite(text, boolean), public.sub_worker_contact(text, text, text) to authenticated;
