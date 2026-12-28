-- A card a worker or their employer adds always waits for the builder to check it, whatever status was sent.
do $$
declare
  f text; d text;
  old constant text := 'case when coalesce(t ->> ''status'', ''current'') = ''current'' then ''pending_verification'' else t ->> ''status'' end';
begin
  foreach f in array array['public.worker_add_tickets(jsonb,text,jsonb,boolean,text)', 'public.sub_add_tickets(text,jsonb,text,jsonb,boolean)'] loop
    d := pg_get_functiondef(f::regprocedure);
    if strpos(d, old) = 0 then raise exception 'rule not found in %', f; end if;
    execute replace(d, old, '''pending_verification''');
  end loop;
end $$;
