-- Uploaded files and photos: one private bucket, each company in its own folder, named <company id>/<file id>.
-- Files can be added and read. There is no policy to change or delete one, the same as records.

insert into storage.buckets (id, name, public, file_size_limit)
values ('files', 'files', false, 10485760)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;

-- the company a path belongs to, or nothing when the path is not in the expected shape
create function private.file_org(path text) returns uuid language sql immutable set search_path = '' as $$
  select case when path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[A-Za-z0-9_-]{1,100}$'
    then split_part(path, '/', 1)::uuid end
$$;

-- an Inspector sees only files attached to a record they are allowed to read, so never one from the money side
create function private.can_see_file(path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(case private.role_in(private.file_org(path))
    when 'Owner' then true when 'Admin' then true when 'Site manager' then true
    when 'Inspector' then exists (
      select 1 from public.records r
      where r.org_id = private.file_org(path) and not private.is_money(r.collection) and r.deleted_at is null
        and strpos(r.data::text, '"' || split_part(path, '/', 2) || '"') > 0)
    else false end, false)
$$;

revoke all on function private.file_org(text), private.can_see_file(text) from public, anon;
grant execute on function private.file_org(text), private.can_see_file(text) to authenticated;

create policy "company files: read" on storage.objects for select to authenticated
  using (bucket_id = 'files' and private.can_see_file(name));
create policy "company files: add" on storage.objects for insert to authenticated
  with check (bucket_id = 'files' and private.role_in(private.file_org(name)) in ('Owner', 'Admin', 'Site manager'));
