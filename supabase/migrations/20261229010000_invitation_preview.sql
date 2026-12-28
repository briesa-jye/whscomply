-- What an invitation link may show before anyone has signed in: who it is for and which company. The link's id is a
-- long random number, so only someone who was sent it can ask, and only while it is unused and in date.
create function public.invitation_preview(invitation uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('email', i.email, 'role', i.role, 'company', o.name, 'name', r.data -> 'v' ->> 'name')
  from public.invitations i
  join public.organisations o on o.id = i.org_id
  left join public.records r on r.org_id = i.org_id and r.collection = 'workers' and r.id = i.person_id and r.deleted_at is null
  where i.id = invitation and i.accepted_at is null and i.expires_at > now()
$$;
revoke all on function public.invitation_preview(uuid) from public;
grant execute on function public.invitation_preview(uuid) to anon, authenticated;
