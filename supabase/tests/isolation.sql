-- Proves one company cannot see or touch another's data, and that roles hold. Run the whole file: it always ends in an
-- error so that nothing it creates is kept. "ALL TESTS PASSED" is the pass; any other message is a failure.
do $$
declare
  a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); s uuid := gen_random_uuid(); w uuid := gen_random_uuid();
  org_a uuid; org_b uuid; inv uuid; n int; failed boolean;
begin
  insert into auth.users (id, aud, role, email, email_confirmed_at) values
    (a, 'authenticated', 'authenticated', 'a@test.invalid', now()), (b, 'authenticated', 'authenticated', 'b@test.invalid', now()),
    (s, 'authenticated', 'authenticated', 's@test.invalid', now()), (w, 'authenticated', 'authenticated', 'w@test.invalid', now());

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  org_a := public.create_organisation('A');
  insert into public.records (org_id, collection, id, data) values (org_a, 'projects', 'p1', '{"name":"A job"}'), (org_a, 'claims', 'c1', '{}');
  insert into public.invitations (org_id, email, role) values (org_a, 's@test.invalid', 'Site manager') returning id into inv;

  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  org_b := public.create_organisation('B');
  select count(*) into n from public.records; if n <> 0 then raise exception 'B can read A records'; end if;
  select count(*) into n from public.audit_events where org_id = org_a; if n <> 0 then raise exception 'B can read A audit'; end if;
  select count(*) into n from public.organisations; if n <> 1 then raise exception 'B sees other companies'; end if;
  select count(*) into n from public.memberships where org_id = org_a; if n <> 0 then raise exception 'B sees A team'; end if;
  select count(*) into n from public.profiles; if n <> 1 then raise exception 'B sees other profiles'; end if;
  update public.records set data = '{}' where org_id = org_a; get diagnostics n = row_count; if n <> 0 then raise exception 'B changed A records'; end if;
  failed := false; begin insert into public.records (org_id, collection, id) values (org_a, 'projects', 'x'); exception when others then failed := true; end;
  if not failed then raise exception 'B wrote into A'; end if;
  failed := false; begin perform public.accept_invitation(inv); exception when others then failed := true; end;
  if not failed then raise exception 'B used an invitation meant for someone else'; end if;

  perform set_config('request.jwt.claims', json_build_object('sub', s, 'role', 'authenticated')::text, true);
  perform public.accept_invitation(inv);
  select count(*) into n from public.records; if n <> 2 then raise exception 'site manager cannot read'; end if;
  failed := false; begin insert into public.records (org_id, collection, id) values (org_a, 'settings', 'x'); exception when others then failed := true; end;
  if not failed then raise exception 'site manager changed settings'; end if;
  failed := false; begin update public.records set deleted_at = now() where id = 'p1'; exception when others then failed := true; end;
  if not failed then raise exception 'site manager deleted'; end if;
  update public.memberships set role = 'Owner' where user_id = s; get diagnostics n = row_count; if n <> 0 then raise exception 'site manager promoted themself'; end if;

  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  update public.records set data = '{"name":"renamed"}', version = 99, created_by = b where id = 'p1';
  select count(*) into n from public.records where id = 'p1' and version = 2 and created_by = a; if n <> 1 then raise exception 'version or author could be forged'; end if;
  failed := false; begin delete from public.records where id = 'p1'; exception when others then failed := true; end;
  if not failed then raise exception 'hard delete allowed'; end if;
  failed := false; begin delete from public.audit_events; exception when others then failed := true; end;
  if not failed then raise exception 'audit trail could be deleted'; end if;
  failed := false; begin delete from public.memberships where user_id = a; exception when others then failed := true; end;
  if not failed then raise exception 'last owner removed'; end if;
  select count(*) into n from public.audit_events where entity = 'projects' and actor = a; if n <> 2 then raise exception 'audit missing: %', n; end if;
  update public.memberships set role = 'Worker' where user_id = s;

  perform set_config('request.jwt.claims', json_build_object('sub', s, 'role', 'authenticated')::text, true);
  select count(*) into n from public.records; if n <> 0 then raise exception 'worker can read company records'; end if;

  set local role anon;
  failed := false; begin perform 1 from public.records; exception when others then failed := true; end;
  if not failed then raise exception 'signed-out visitor can query records'; end if;
  failed := false; begin perform public.create_organisation('x'); exception when others then failed := true; end;
  if not failed then raise exception 'signed-out visitor can create a company'; end if;

  raise exception 'ALL TESTS PASSED';
end $$;
