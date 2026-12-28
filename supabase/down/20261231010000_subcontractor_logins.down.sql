drop policy if exists "subcontractor files: read own" on storage.objects;
drop policy if exists "subcontractor files: add" on storage.objects;
drop function if exists public.sub_respond_invite(text, boolean), public.sub_worker_contact(text, text, text);
drop function if exists private.sub_in(uuid), private.sub_file(text, text);
drop function if exists public.sub_workspace(), public.sub_update(jsonb), public.sub_save_docs(jsonb), public.sub_sign_swms(text, text, text),
  public.sub_add_worker(text, jsonb), public.sub_add_tickets(text, jsonb, text, jsonb, boolean), public.sub_request_site(text, text, text), public.sub_cancel_request(text);
drop function if exists private.sub_me(), private.among(jsonb, text[]), private.sub_log(uuid, text, text, text, text, text, text), private.sub_worker(uuid, text, text);
-- the 'Subcontractor' role value stays: Postgres cannot remove one
drop trigger if exists records_no_borrowed_files on public.records;
drop function if exists private.no_borrowed_files();
