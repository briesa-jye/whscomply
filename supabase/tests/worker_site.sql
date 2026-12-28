-- What a worker can do on site, and what they cannot. Rolls back, so it leaves nothing behind.
begin;
do $$
declare
  boss uuid := gen_random_uuid(); wu uuid := gen_random_uuid(); org uuid; inv uuid; out jsonb; t jsonb; n int;
begin
  insert into auth.users (id, email, email_confirmed_at) values (boss, 'boss@site.test', now()), (wu, 'w1@site.test', now());
  insert into public.organisations (name) values ('A') returning id into org;
  insert into public.memberships (org_id, user_id, role) values (org, boss, 'Owner');
  insert into public.records (org_id, collection, id, project_id, data) values
    (org, 'workers', 'w1', null, '{"v":{"id":"w1","name":"Kai One","projects":["p1"],"company":"own","inducted":[],"tickets":[{"id":"old","kind":"First aid","number":"1","expires":null}]}}'),
    (org, 'projects', 'p1', null, '{"v":{"id":"p1","name":"Mine","client":"Secret client","onSite":["w2"],"details":{"contractValue":9,"perimeter":[{"lat":-33.0,"lng":151.0},{"lat":-33.0,"lng":151.002},{"lat":-33.002,"lng":151.002},{"lat":-33.002,"lng":151.0}]}}}'),
    (org, 'projects', 'p2', null, '{"v":{"id":"p2","name":"Not mine"}}'),
    (org, 'swms', 's1', 'p1', '{"v":{"id":"s1","projectId":"p1","title":"Heights","status":"Active","version":2,"required":["w1","w2"],"signed":["w2"],"signatures":[{"workerId":"w2","path":"M9 9"}],"steps":[]}}'),
    (org, 'swms', 's2', 'p1', '{"v":{"id":"s2","title":"Other crew","status":"Active","version":1,"required":["w2"],"signed":[]}}'),
    (org, 'siteInductions', 'i1', 'p1', '{"v":{"id":"i1","projectId":"p1","draft":{"title":"Unpublished"},"versions":[{"version":1,"content":{"slides":[{}],"questions":[{}],"passMark":80}}]}}'),
    (org, 'gateLog', 'g0', 'p1', '{"v":{"id":"g0","projectId":"p1","workerId":"w2","kind":"on"},"n":0}');

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', boss)::text, true);
  insert into public.invitations (org_id, email, role, person_id) values (org, 'w1@site.test', 'Worker', 'w1') returning id into inv;
  perform set_config('request.jwt.claims', json_build_object('sub', wu)::text, true);
  perform public.accept_invitation(inv);

  out := public.worker_workspace();
  if (out -> 'rows')::text ~ '(Secret client|contractValue|Not mine|Other crew|M9 9|Unpublished|"w2")' then raise exception 'leak: %', out; end if;

  -- check in: not before an induction and a white card, and only on the site
  begin perform public.worker_gate('p1', 'on', -33.001, 151.001, 10); raise exception 'checked in without induction';
  exception when raise_exception then if sqlerrm not like 'You need a site induction%' then raise; end if; end;
  begin perform public.worker_induct('p1', 'Kai One', 50); raise exception 'passed with a fail';
  exception when raise_exception then if sqlerrm not like 'That did not reach%' then raise; end if; end;
  begin perform public.worker_induct('p2', 'Kai One', 100); raise exception 'inducted to another site';
  exception when raise_exception then if sqlerrm not like 'You are not allocated%' then raise; end if; end;
  perform public.worker_induct('p1', 'Kai One', 100);
  begin perform public.worker_gate('p1', 'on', -33.001, 151.001, 10); raise exception 'checked in without a white card';
  exception when raise_exception then if sqlerrm not like 'Your white card%' then raise; end if; end;
  perform public.worker_add_tickets('[{"id":"wc","kind":"General construction induction (white card)","number":"2","expires":null,"status":"verified","verification":{"by":"me"}},{"id":"old","kind":"Changed","number":"x","expires":null}]', 'Carpenter', null, true);
  begin perform public.worker_gate('p1', 'on', -34.0, 151.0, 10); raise exception 'checked in from far away';
  exception when raise_exception then if sqlerrm not like 'You are not inside%' then raise; end if; end;
  begin perform public.worker_gate('p1', 'on', -33.001, 151.001, 500); raise exception 'checked in with a vague reading';
  exception when raise_exception then if sqlerrm not like 'You are not inside%' then raise; end if; end;
  perform public.worker_gate('p1', 'on', -33.001, 151.001, 10);
  perform public.worker_gate('p1', 'on', -33.001, 151.001, 10);

  perform public.worker_sign_swms('s1', 'M1 1 L2 2');
  begin perform public.worker_sign_swms('s2', 'M1 1'); raise exception 'signed another crew''s SWMS';
  exception when raise_exception then if sqlerrm not like 'You have not been added%' then raise; end if; end;
  perform public.worker_add_note('p1', 'Loose board');
  perform public.worker_add_photo('p1', '{"file":{"id":"f1","name":"a.jpg","mime":"image/jpeg","size":1},"tag":"Hazard","location":"","caption":"","by":"someone else"}');

  select count(*) into n from public.records;
  if n <> 0 then raise exception 'worker read % records directly', n; end if;
  if jsonb_array_length(public.worker_workspace() -> 'rows') < 8 then raise exception 'own rows missing'; end if;

  reset role;
  select data -> 'v' into t from public.records where org_id = org and collection = 'workers' and id = 'w1';
  if t -> 'tickets' -> 0 ->> 'kind' <> 'First aid' or jsonb_array_length(t -> 'tickets') <> 2 or t -> 'tickets' -> 1 ? 'verification' or t -> 'tickets' -> 1 ->> 'status' <> 'pending_verification'
     or t ->> 'role' <> 'Carpenter' or not (t -> 'inducted' ? 'p1') then raise exception 'worker record wrong: %', t; end if;
  select data -> 'v' into t from public.records where org_id = org and collection = 'projects' and id = 'p1';
  if t -> 'onSite' <> '["w2","w1"]'::jsonb or t ->> 'client' <> 'Secret client' then raise exception 'project wrong: %', t; end if;
  select count(*) into n from public.records where org_id = org and collection = 'gateLog';
  if n <> 2 then raise exception 'expected 2 gate entries, got %', n; end if;
  select data -> 'v' into t from public.records where org_id = org and collection = 'swms' and id = 's1';
  if jsonb_array_length(t -> 'signatures') <> 2 or not (t -> 'signed' ? 'w1') then raise exception 'swms wrong: %', t; end if;
  select data -> 'v' into t from public.records where org_id = org and collection = 'sitePhotos';
  if t ->> 'by' <> 'Kai One' then raise exception 'photo wrong: %', t; end if;
  select count(*) into n from public.records where org_id = org and collection = 'audit';
  if n < 5 then raise exception 'audit entries missing: %', n; end if;
  raise notice 'worker site: all checks passed';
end $$;
rollback;
