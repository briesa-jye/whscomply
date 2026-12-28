-- File access check. Runs inside a transaction and rolls back, so it leaves nothing behind.
begin;
do $$
declare
  a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); insp uuid := gen_random_uuid();
  org_a uuid; org_b uuid; n int;
begin
  insert into auth.users (id, email) values (a, 'a@files.test'), (b, 'b@files.test'), (insp, 'i@files.test');
  insert into public.organisations (name) values ('A') returning id into org_a;
  insert into public.organisations (name) values ('B') returning id into org_b;
  insert into public.memberships (org_id, user_id, role) values (org_a, a, 'Owner'), (org_b, b, 'Owner'), (org_a, insp, 'Inspector');
  insert into public.records (org_id, collection, id, data) values
    (org_a, 'defects', 'd1', '{"v":{"photos":[{"id":"sitefile"}]}}'),
    (org_a, 'quotes', 'q1', '{"v":{"files":[{"id":"moneyfile"}]}}');

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', a)::text, true);
  insert into storage.objects (bucket_id, name) values ('files', org_a || '/sitefile'), ('files', org_a || '/moneyfile');
  select count(*) into n from storage.objects where bucket_id = 'files';
  if n <> 2 then raise exception 'owner should see 2, saw %', n; end if;

  perform set_config('request.jwt.claims', json_build_object('sub', b)::text, true);
  select count(*) into n from storage.objects where bucket_id = 'files';
  if n <> 0 then raise exception 'another company saw % files', n; end if;
  begin
    insert into storage.objects (bucket_id, name) values ('files', org_a || '/intruder');
    raise exception 'another company added a file';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into storage.objects (bucket_id, name) values ('files', 'not-a-company/x');
    raise exception 'a badly named file was accepted';
  exception when insufficient_privilege then null;
  end;

  perform set_config('request.jwt.claims', json_build_object('sub', insp)::text, true);
  select count(*) into n from storage.objects where bucket_id = 'files';
  if n <> 1 then raise exception 'inspector should see 1, saw %', n; end if;
  begin
    insert into storage.objects (bucket_id, name) values ('files', org_a || '/byinspector');
    raise exception 'inspector added a file';
  exception when insufficient_privilege then null;
  end;
  reset role;
end $$;
select 'files: all checks passed' as result;
rollback;
