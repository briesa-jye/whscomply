drop policy if exists "worker files: read own" on storage.objects;
drop policy if exists "worker files: add" on storage.objects;
drop function if exists private.worker_in(uuid), private.worker_file(text, text);
drop function if exists public.worker_sign_swms(text, text, text), public.worker_gate(text, text, double precision, double precision, double precision, integer, text),
  public.worker_induct(text, text, integer, jsonb, text), public.worker_add_tickets(jsonb, text, jsonb, boolean, text),
  public.worker_add_note(text, text, jsonb, text), public.worker_add_photo(text, jsonb, text);
drop function if exists private.prepend(uuid, text, text, text, jsonb), private.new_id(text), private.zone_or_sydney(text),
  private.worker_log(uuid, text, text, text, text, text, text, text), private.on_site(jsonb, double precision, double precision, double precision);
-- worker_workspace() keeps the newer shape; run 20261229000000 again for the older one
