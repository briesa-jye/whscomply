-- A client accepts a quote from its link without signing in. This only notes who accepted and when on the quote; the
-- builder's app then moves the job on the same way it does for one recorded by hand. It answers 'accepted', 'closed'
-- (no longer open) or 'unknown'. The quote's id travels only in the link that was sent.
create function public.accept_quote(quote text, number text, revision integer, name text) returns text
language plpgsql security definer set search_path = '' as $$
declare r public.records; v jsonb; n int;
begin
  if length(trim(coalesce(name, ''))) not between 2 and 200 then raise exception 'Type your full name'; end if;
  select count(*) into n from public.records x
    where x.collection = 'quotes' and x.id = quote and x.deleted_at is null and x.data -> 'v' ->> 'number' = accept_quote.number;
  if n <> 1 then return 'unknown'; end if;
  select * into r from public.records x
    where x.collection = 'quotes' and x.id = quote and x.deleted_at is null and x.data -> 'v' ->> 'number' = accept_quote.number for update;
  v := r.data -> 'v';
  if (v ->> 'revision')::int is distinct from accept_quote.revision then return 'closed'; end if;
  if v ? 'clientAccepted' or v ->> 'status' = 'Accepted' then return 'accepted'; end if;
  if v ->> 'status' <> 'Sent'
     or (v ->> 'issuedOn')::date + coalesce((v ->> 'validDays')::int, 30) < (now() at time zone 'Australia/Sydney')::date then
    return 'closed';
  end if;
  update public.records x set data = jsonb_set(x.data, '{v,clientAccepted}', jsonb_build_object(
      'by', trim(name), 'at', to_char(now() at time zone 'Australia/Sydney', 'YYYY-MM-DD')))
    where x.org_id = r.org_id and x.collection = 'quotes' and x.id = r.id;
  return 'accepted';
end $$;
revoke all on function public.accept_quote(text, text, integer, text) from public;
grant execute on function public.accept_quote(text, text, integer, text) to anon, authenticated;
