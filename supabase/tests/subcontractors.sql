-- What a signed-in subcontractor can do, and what they cannot. Rolls back, so it leaves nothing behind.
begin;
do $$
declare
  boss uuid := gen_random_uuid(); su uuid := gen_random_uuid(); wu uuid := gen_random_uuid(); org uuid; inv uuid; winv uuid; out jsonb; t jsonb; n int;
begin
  insert into auth.users (id, email, email_confirmed_at) values (boss, 'boss@site.test', now()), (su, 's1@site.test', now()), (wu, 'w@site.test', now());
  insert into public.organisations (name) values ('A') returning id into org;
  insert into public.memberships (org_id, user_id, role) values (org, boss, 'Owner');
  insert into storage.objects (bucket_id, name, owner_id) values ('files', org || '/bossfile', boss::text), ('files', org || '/ownfile', su::text), ('files', org || '/given', boss::text);
  insert into public.records (org_id, collection, id, project_id, data) values
    (org, 'subs', 'sub1', null, '{"v":{"id":"sub1","name":"Apex","contact":"Sam","trade":"Steel","projects":["p1"],"approved":true,"docs":[{"id":"d0","kind":"Licence","expires":null,"files":[{"id":"given"}]}],"prequal":[{"id":"q","text":"Internal check","done":false}]}}'),
    (org, 'subs', 'sub2', null, '{"v":{"id":"sub2","name":"Other Co","projects":["p1"],"docs":[]}}'),
    (org, 'workers', 'w-a', null, '{"v":{"id":"w-a","name":"Kai","company":"sub1","projects":[],"inducted":[],"tickets":[]}}'),
    (org, 'workers', 'w-b', null, '{"v":{"id":"w-b","name":"Not Theirs","company":"sub2","projects":["p1"],"inducted":[],"tickets":[]}}'),
    (org, 'projects', 'p1', null, '{"v":{"id":"p1","name":"Mine","client":"Secret client","details":{"contractValue":9}}}'),
    (org, 'projects', 'p2', null, '{"v":{"id":"p2","name":"Hidden site"}}'),
    (org, 'projects', 'p3', null, '{"v":{"id":"p3","name":"Invited site","address":"3 High St","client":"Secret client"}}'),
    (org, 'invites', 'inv1', null, '{"v":{"id":"inv1","subId":"sub1","projectId":"p3","status":"Pending"}}'),
    (org, 'invites', 'inv2', null, '{"v":{"id":"inv2","subId":"sub2","projectId":"p2","status":"Pending"}}'),
    (org, 'quotes', 'q1', null, '{"v":{"id":"q1","total":"Secret quote"}}'),
    (org, 'swms', 's1', 'p1', '{"v":{"id":"s1","projectId":"p1","title":"Heights","status":"Active","version":1,"required":["w-a","w-b"],"signed":["w-b"],"signatures":[{"workerId":"w-b","path":"M9 9"}],"steps":[]}}');

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', boss)::text, true);
  insert into public.invitations (org_id, email, role, person_id) values (org, 's1@site.test', 'Subcontractor', 'sub1') returning id into inv;
  insert into public.invitations (org_id, email, role, person_id) values (org, 'w@site.test', 'Worker', 'w-b') returning id into winv;
  perform set_config('request.jwt.claims', json_build_object('sub', su)::text, true);
  perform public.accept_invitation(inv);

  out := public.sub_workspace();
  if (out -> 'rows')::text ~ '(Secret client|contractValue|Hidden site|Secret quote|Other Co|Not Theirs|Internal check|M9 9|w-b)' then raise exception 'leak: %', out; end if;
  select count(*) into n from public.records;
  if n <> 0 then raise exception 'subcontractor read % records directly', n; end if;
  select count(*) into n from public.memberships;
  if n <> 1 then raise exception 'subcontractor sees the team'; end if;
  select count(*) into n from storage.objects where name like org || '/%';
  if n <> 2 then raise exception 'subcontractor sees % files', n; end if;

  perform public.sub_update('{"phone":"0400","approved":false,"projects":["p2"]}');
  perform public.sub_save_docs('[{"id":"d0","kind":"Licence","expires":null,"files":[{"id":"given"}]},{"id":"d1","kind":"Insurance","expires":"2027-01-01","files":[{"id":"ownfile"}]}]');
  begin perform public.sub_save_docs('[{"id":"d2","kind":"X","expires":null,"files":[{"id":"bossfile"}]}]'); raise exception 'borrowed a file';
  exception when raise_exception then if sqlerrm not like 'That file is not yours%' then raise; end if; end;

  perform public.sub_sign_swms('s1', 'w-a', 'M1 1 L2 2');
  begin perform public.sub_sign_swms('s1', 'w-b', 'M1 1'); raise exception 'signed for another crew';
  exception when raise_exception then if sqlerrm not like 'That person is not in your crew%' then raise; end if; end;
  perform public.sub_add_worker('w-new1', '{"name":"Jo New","role":"Fixer","projects":["p1"],"company":"sub2","inducted":["p1"]}');
  perform public.sub_add_tickets('w-new1', '[{"id":"t1","kind":"White card","number":"1","expires":null,"status":"verified"}]', null, null, true);
  begin perform public.sub_add_tickets('w-b', '[]'); raise exception 'changed another crew';
  exception when raise_exception then if sqlerrm not like 'That person is not in your crew%' then raise; end if; end;
  begin perform public.sub_request_site('sr-abc1', 'w-new1', 'p2'); raise exception 'asked for a project they are not on';
  exception when raise_exception then if sqlerrm not like 'You are not on that project%' then raise; end if; end;
  perform public.sub_request_site('sr-abc2', 'w-new1', 'p1');
  perform public.sub_cancel_request('sr-abc2');
  begin perform public.worker_workspace(); raise exception 'used the worker view';
  exception when raise_exception then if sqlerrm = 'used the worker view' then raise; end if; end;

  if (public.sub_workspace() -> 'rows')::text !~ 'Invited site' then raise exception 'invited project missing'; end if;
  begin perform public.sub_respond_invite('inv2', true); raise exception 'answered another business''s invitation';
  exception when raise_exception then if sqlerrm not like 'That invitation is no longer open%' then raise; end if; end;
  perform public.sub_respond_invite('inv1', true);
  perform public.sub_worker_contact('w-new1', '0411', 'jo@x.test');

  -- a worker cannot verify their own card or attach someone else's file
  perform set_config('request.jwt.claims', json_build_object('sub', wu)::text, true);
  perform public.accept_invitation(winv);
  perform public.worker_add_tickets('[{"id":"wc","kind":"White card","number":"2","expires":null,"status":"verified"}]');
  begin perform public.worker_add_tickets('[{"id":"x","kind":"First aid","number":"2","expires":null,"files":[{"id":"bossfile"}]}]'); raise exception 'worker borrowed a file';
  exception when raise_exception then if sqlerrm not like 'That file is not yours%' then raise; end if; end;

  reset role;
  if (select data -> 'v' -> 'tickets' -> 0 ->> 'status' from public.records where org_id = org and id = 'w-b') is distinct from 'pending_verification' then raise exception 'worker self-verified'; end if;
  select data -> 'v' into t from public.records where org_id = org and collection = 'subs' and id = 'sub1';
  if t ->> 'phone' <> '0400' or t ->> 'approved' <> 'true' or t -> 'projects' <> '["p1","p3"]' or jsonb_array_length(t -> 'docs') <> 2 or not (t ? 'prequal') then raise exception 'sub record wrong: %', t; end if;
  select data -> 'v' into t from public.records where org_id = org and collection = 'workers' and id = 'w-new1';
  if t ->> 'company' <> 'sub1' or t -> 'projects' <> '[]' or t -> 'inducted' <> '[]' or (t -> 'tickets' -> 0 ->> 'status') is distinct from 'pending_verification' then raise exception 'worker wrong: %', t; end if;
  select data -> 'v' into t from public.records where org_id = org and collection = 'swms' and id = 's1';
  if not (t -> 'signed' ? 'w-a') or not (t -> 'signed' ? 'w-b') or jsonb_array_length(t -> 'signatures') <> 2 then raise exception 'swms wrong: %', t; end if;
  if (select data -> 'v' ->> 'status' from public.records where org_id = org and collection = 'siteRequests') <> 'Cancelled' then raise exception 'request wrong'; end if;
end $$;
select 'subcontractors: all checks passed' as result;
rollback;
