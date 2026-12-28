-- Takes worker sign-ins off. Worker memberships stay, with no access to anything.
drop function if exists public.worker_workspace(), public.worker_sign(text, text, text), public.worker_update_me(text, text, jsonb), public.worker_save_signature(text);
drop function if exists private.worker_me(), private.only(jsonb, text[]), private.mine(jsonb, text), private.good_path(text);
alter table public.invitations drop constraint if exists worker_invite_names_a_person;
alter table public.invitations drop column if exists person_id;
drop index if exists public.memberships_person_idx;
alter table public.memberships drop column if exists person_id;
