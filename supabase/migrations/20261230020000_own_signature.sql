-- Company settings are only for an Owner or Admin to change, but anyone in the office may keep their own saved
-- signature there. This changes that one entry and nothing else.
create function public.save_my_signature(org uuid, path text) returns void
language plpgsql security definer set search_path = '' as $$
declare key text; all_signatures jsonb;
begin
  if coalesce(private.role_in(org)::text, '') not in ('Owner', 'Admin', 'Site manager', 'Inspector') then
    raise exception 'You cannot save a signature here';
  end if;
  if path is not null and not private.good_path(path) then raise exception 'That signature could not be read'; end if;
  select 'user:' || lower(u.email) into key from auth.users u where u.id = auth.uid();
  select coalesce(data -> 'v' -> 'signatures', '{}'::jsonb) into all_signatures from public.records r
    where r.org_id = save_my_signature.org and r.collection = 'settings' and r.id = '_' for update;
  if not found then return; end if;
  all_signatures := case when path is null then all_signatures - key else all_signatures || jsonb_build_object(key, path) end;
  update public.records r set data = jsonb_set(data, '{v,signatures}', all_signatures)
    where r.org_id = save_my_signature.org and r.collection = 'settings' and r.id = '_';
end $$;
revoke all on function public.save_my_signature(uuid, text) from public, anon;
grant execute on function public.save_my_signature(uuid, text) to authenticated;
