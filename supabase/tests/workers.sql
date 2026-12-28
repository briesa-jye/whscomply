-- Worker access check. Runs inside a transaction and rolls back, so it leaves nothing behind.
begin;
do $$
declare
  boss uuid := gen_random_uuid(); wu uuid := gen_random_uuid(); org uuid; inv uuid; out jsonb; n int; t jsonb;
begin
  insert into auth.users (id, email, email_confirmed_at) values (boss, 'boss@workers.test', now()), (wu, 'w1@workers.test', now());
  insert into public.organisations (name) values ('A') returning id into org;
  insert into public.memberships (org_id, user_id, role) values (org, boss, 'Owner');
  insert into public.records (org_id, collection, id, data) values
    (org, 'workers', 'w1', '{"v":{"id":"w1","name":"One","projects":["p1"],"company":"own","tickets":[]}}'),
    (org, 'workers', 'w2', '{"v":{"id":"w2","name":"Two","projects":["p2"],"tickets":[]}}'),
    (org, 'projects', 'p1', '{"v":{"id":"p1","name":"Mine","client":"Secret client","details":{"contractValue":9}}}'),
    (org, 'projects', 'p2', '{"v":{"id":"p2","name":"Not mine"}}'),
    (org, 'quotes', 'q1', '{"v":{"id":"q1","total":100}}'),
    (org, 'talks', 't1', '{"v":{"id":"t1","topic":"Dust","date":"2999-01-01","expected":["w1","w2"],"attended":["w2"],"sentTo":["w1"],"signatures":[{"workerId":"w2","path":"M1 1"}]}}'),
    (org, 'talks', 't2', '{"v":{"id":"t2","topic":"Other","date":"2999-01-01","expected":["w2"]}}'),
    (org, 'talks', 't3', '{"v":{"id":"t3","topic":"Old","date":"2001-01-01","expected":["w1"]}}'),
    (org, 'settings', '_', '{"v":{"company":{"name":"A"},"warnDays":30,"signatures":{"w2":"M2 2"},"requirements":[1]}}');

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', boss)::text, true);
  begin
    insert into public.invitations (org_id, email, role) values (org, 'x@workers.test', 'Worker');
    raise exception 'a worker invitation without a person was accepted';
  exception when check_violation then null;
  end;
  insert into public.invitations (org_id, email, role, person_id) values (org, 'w1@workers.test', 'Worker', 'w1') returning id into inv;

  perform set_config('request.jwt.claims', json_build_object('sub', wu)::text, true);
  perform public.accept_invitation(inv);
  select count(*) into n from public.records;
  if n <> 0 then raise exception 'worker read % records directly', n; end if;
  select count(*) into n from public.memberships;
  if n <> 1 then raise exception 'worker saw % memberships', n; end if;
  select count(*) into n from public.profiles;
  if n <> 1 then raise exception 'worker saw % profiles', n; end if;

  out := public.worker_workspace();
  if (out -> 'rows')::text ~ '(Secret client|contractValue|Not mine|"q1"|Other|requirements|M2 2|M1 1|"w2")' then raise exception 'leak: %', out; end if;
  if jsonb_array_length(out -> 'rows') <> 5 then raise exception 'expected 5 rows, got %', out; end if;

  perform public.worker_sign('t1', 'M3 3 L4 4');
  perform public.worker_sign('t1', 'M3 3 L4 4');
  begin perform public.worker_sign('t2', 'M3 3'); raise exception 'signed a meeting they are not on'; exception when raise_exception then if sqlerrm not like 'You have not%' then raise; end if; end;
  begin perform public.worker_sign('t3', 'M3 3'); raise exception 'signed a finished meeting'; exception when raise_exception then if sqlerrm not like 'This one has finished' then raise; end if; end;
  begin perform public.worker_sign('t1', '<script>'); raise exception 'bad path accepted'; exception when raise_exception then if sqlerrm not like 'That signature%' then raise; end if; end;
  perform public.worker_update_me('0400 000 000', 'w1@workers.test', '{"email":true}');
  perform public.worker_save_signature('M5 5');

  update public.records set data = '{}' where id = 'w2';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'worker changed a record'; end if;

  reset role;
  select data -> 'v' into t from public.records where org_id = org and id = 't1';
  if jsonb_array_length(t -> 'signatures') <> 2 then raise exception 'signatures wrong: %', t; end if;
  select data -> 'v' into t from public.records where org_id = org and id = 'w1';
  if t ->> 'phone' <> '0400 000 000' or t ->> 'name' <> 'One' then raise exception 'contact wrong: %', t; end if;
  select data -> 'v' -> 'signatures' into t from public.records where org_id = org and collection = 'settings';
  if t ->> 'w1' <> 'M5 5' or t ->> 'w2' <> 'M2 2' then raise exception 'saved signatures wrong: %', t; end if;

  -- removed from the company: nothing left
  delete from public.memberships where org_id = org and user_id = wu;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', wu)::text, true);
  begin perform public.worker_workspace(); raise exception 'removed worker still has access'; exception when raise_exception then if sqlerrm not like 'This account is not linked%' then raise; end if; end;
  reset role;
end $$;
select 'workers: all checks passed' as result;
rollback;
