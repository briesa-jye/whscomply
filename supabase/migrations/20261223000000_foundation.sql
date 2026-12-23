-- WHSCOMPLY foundation: companies, people, records and the audit trail, each company sealed off from every other.
-- Deny by default: a signed-in person reaches only what a policy below allows. Signed-out visitors reach nothing.
-- Records are never hard deleted; deleting sets deleted_at.

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create type public.app_role as enum ('Owner', 'Admin', 'Site manager', 'Worker', 'Inspector');

create table public.organisations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 200),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users on delete set null
);

create table public.profiles (
  user_id uuid primary key references auth.users on delete cascade,
  full_name text not null default '',
  email text not null default ''
);

create table public.memberships (
  org_id uuid not null references public.organisations on delete restrict,
  user_id uuid not null references auth.users on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
create index memberships_user_idx on public.memberships (user_id);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations on delete cascade,
  email text not null check (email = lower(trim(email)) and position('@' in email) > 1),
  role public.app_role not null,
  invited_by uuid default auth.uid() references auth.users on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  accepted_at timestamptz
);
create index invitations_org_idx on public.invitations (org_id);
create index invitations_invited_by_idx on public.invitations (invited_by);

-- One row per item in the app (a project, a SWMS, a claim). The screens' own shape is kept in `data`; the columns here are
-- what has to be secured, indexed or checked. Busy or sensitive kinds can move to their own tables later.
create table public.records (
  org_id uuid not null references public.organisations on delete restrict,
  collection text not null check (collection ~ '^[A-Za-z]{2,40}$'),
  id text not null check (length(id) between 1 and 100),
  project_id text,
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object'),
  version integer not null default 1,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users on delete set null,
  deleted_at timestamptz,
  primary key (org_id, collection, id)
);
create index records_project_idx on public.records (org_id, project_id);
create index records_created_by_idx on public.records (created_by);
create index records_updated_by_idx on public.records (updated_by);
create index organisations_created_by_idx on public.organisations (created_by);

create table public.audit_events (
  id bigint generated always as identity primary key,
  org_id uuid not null,
  occurred_at timestamptz not null default now(),
  actor uuid,
  action text not null,
  entity text not null,
  entity_id text not null,
  before jsonb,
  after jsonb
);
create index audit_events_org_idx on public.audit_events (org_id, occurred_at desc);

-- ---------- who is allowed what ----------

create function private.role_in(org uuid) returns public.app_role
language sql stable security definer set search_path = '' as $$
  select role from public.memberships where org_id = org and user_id = (select auth.uid())
$$;

-- money and sales: office and site management only
create function private.is_money(c text) returns boolean language sql immutable set search_path = '' as $$
  select c in ('leads', 'quotes', 'rates', 'tenders', 'jobBudgets', 'variations', 'claims')
$$;
-- company set-up: only an Owner or Admin changes these
create function private.is_admin_only(c text) returns boolean language sql immutable set search_path = '' as $$
  select c in ('settings', 'members', 'formDefs', 'siteInductions')
$$;

-- Workers get no access here yet: seeing only their own records is built with the worker sign-in.
create function private.can_read(org uuid, c text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(case private.role_in(org)
    when 'Owner' then true when 'Admin' then true when 'Site manager' then true
    when 'Inspector' then not private.is_money(c)
    else false end, false)
$$;
create function private.can_write(org uuid, c text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(case private.role_in(org)
    when 'Owner' then true when 'Admin' then true
    when 'Site manager' then not private.is_admin_only(c)
    else false end, false)
$$;

revoke all on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;

-- ---------- row level security ----------

alter table public.organisations enable row level security;
alter table public.profiles enable row level security;
alter table public.memberships enable row level security;
alter table public.invitations enable row level security;
alter table public.records enable row level security;
alter table public.audit_events enable row level security;

revoke all on public.organisations, public.profiles, public.memberships, public.invitations, public.records, public.audit_events from anon, authenticated;
grant select, update (name) on public.organisations to authenticated;
grant select, update (full_name) on public.profiles to authenticated;
grant select, update (role), delete on public.memberships to authenticated;
grant select, insert (org_id, email, role), delete on public.invitations to authenticated;
grant select, insert, update on public.records to authenticated;
grant select on public.audit_events to authenticated;

create policy "members see their company" on public.organisations for select to authenticated
  using (private.role_in(id) is not null);
create policy "owners and admins rename it" on public.organisations for update to authenticated
  using (private.role_in(id) in ('Owner', 'Admin')) with check (private.role_in(id) in ('Owner', 'Admin'));

create policy "own profile and colleagues" on public.profiles for select to authenticated
  using (user_id = (select auth.uid()) or exists (
    select 1 from public.memberships m where m.user_id = profiles.user_id and private.role_in(m.org_id) is not null));
create policy "edit own profile" on public.profiles for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "see the team" on public.memberships for select to authenticated
  using (user_id = (select auth.uid()) or private.role_in(org_id) is not null);
create policy "change roles" on public.memberships for update to authenticated
  using (private.role_in(org_id) = 'Owner' or (private.role_in(org_id) = 'Admin' and role <> 'Owner'))
  with check (private.role_in(org_id) = 'Owner' or (private.role_in(org_id) = 'Admin' and role <> 'Owner'));
create policy "remove people" on public.memberships for delete to authenticated
  using (private.role_in(org_id) = 'Owner' or (private.role_in(org_id) = 'Admin' and role <> 'Owner'));

create policy "see invitations" on public.invitations for select to authenticated
  using (private.role_in(org_id) in ('Owner', 'Admin'));
create policy "invite people" on public.invitations for insert to authenticated
  with check (private.role_in(org_id) = 'Owner' or (private.role_in(org_id) = 'Admin' and role <> 'Owner'));
create policy "withdraw invitations" on public.invitations for delete to authenticated
  using (private.role_in(org_id) in ('Owner', 'Admin'));

create policy "read records" on public.records for select to authenticated using (private.can_read(org_id, collection));
create policy "add records" on public.records for insert to authenticated with check (private.can_write(org_id, collection));
create policy "change records" on public.records for update to authenticated
  using (private.can_write(org_id, collection)) with check (private.can_write(org_id, collection));

create policy "owners and admins read the audit trail" on public.audit_events for select to authenticated
  using (private.role_in(org_id) in ('Owner', 'Admin'));

-- ---------- rules the database enforces itself ----------

-- who and when come from the server, never from the browser; identity cannot be moved; only Owners and Admins delete
create function private.stamp_record() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.version := 1;
    new.created_at := now();
    new.created_by := auth.uid();
    new.deleted_at := null;
  else
    if (new.org_id, new.collection, new.id) is distinct from (old.org_id, old.collection, old.id) then
      raise exception 'A record cannot be moved';
    end if;
    if new.deleted_at is distinct from old.deleted_at and auth.uid() is not null
       and private.role_in(old.org_id) not in ('Owner', 'Admin') then
      raise exception 'Only an Owner or Admin can delete or restore';
    end if;
    new.version := old.version + 1;
    new.created_at := old.created_at;
    new.created_by := old.created_by;
  end if;
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;
create trigger records_stamp before insert or update on public.records for each row execute function private.stamp_record();

create function private.audit() returns trigger language plpgsql security definer set search_path = '' as $$
declare
  o jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  n jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  r jsonb := coalesce(n, o);
begin
  insert into public.audit_events (org_id, actor, action, entity, entity_id, before, after)
  values (
    (r ->> 'org_id')::uuid, auth.uid(), lower(tg_op),
    case when tg_table_name = 'records' then r ->> 'collection' else tg_table_name end,
    coalesce(r ->> 'id', r ->> 'user_id'),
    case when tg_table_name = 'records' then o -> 'data' else o end,
    case when tg_table_name = 'records' then n -> 'data' || jsonb_build_object('_deleted', n ->> 'deleted_at' is not null) else n end
  );
  return null;
end $$;
create trigger records_audit after insert or update on public.records for each row execute function private.audit();
create trigger memberships_audit after insert or update or delete on public.memberships for each row execute function private.audit();

create function private.keep_audit() returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'The audit trail cannot be changed';
end $$;
create trigger audit_events_keep before update or delete on public.audit_events for each row execute function private.keep_audit();

create function private.keep_an_owner() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'Owner' and (tg_op = 'DELETE' or new.role <> 'Owner') then
    -- lock the company so two owners cannot remove each other at once
    perform 1 from public.organisations where id = old.org_id for update;
    if not exists (select 1 from public.memberships where org_id = old.org_id and role = 'Owner' and user_id <> old.user_id) then
      raise exception 'A company needs at least one Owner';
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger memberships_keep_owner before update or delete on public.memberships for each row execute function private.keep_an_owner();

create function private.new_profile() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (user_id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''), coalesce(new.email, ''));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function private.new_profile();

revoke all on function private.stamp_record(), private.audit(), private.keep_audit(), private.keep_an_owner(), private.new_profile() from public, anon, authenticated;

-- ---------- the two things a person does before they belong to a company ----------

create function public.create_organisation(org_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare new_id uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if (select count(*) from public.organisations where created_by = auth.uid()) >= 5 then
    raise exception 'Too many companies created by this account';
  end if;
  insert into public.organisations (name, created_by) values (trim(org_name), auth.uid()) returning id into new_id;
  insert into public.memberships (org_id, user_id, role) values (new_id, auth.uid(), 'Owner');
  return new_id;
end $$;

-- only the confirmed owner of the invited email address can take the place
create function public.accept_invitation(invitation uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare inv public.invitations;
begin
  select i.* into inv from public.invitations i
    join auth.users u on u.id = auth.uid() and u.email_confirmed_at is not null and lower(u.email) = i.email
    where i.id = invitation and i.accepted_at is null and i.expires_at > now()
    for update of i;
  if inv.id is null then raise exception 'This invitation is not valid for your account'; end if;
  insert into public.memberships (org_id, user_id, role) values (inv.org_id, auth.uid(), inv.role)
    on conflict (org_id, user_id) do nothing;
  update public.invitations set accepted_at = now() where id = inv.id;
  return inv.org_id;
end $$;

revoke all on function public.create_organisation(text), public.accept_invitation(uuid) from public, anon;
grant execute on function public.create_organisation(text), public.accept_invitation(uuid) to authenticated;
