-- Removes the foundation. This destroys every company's data: for a project with no real customers only.
drop trigger if exists on_auth_user_created on auth.users;
drop function if exists public.create_organisation(text), public.accept_invitation(uuid);
drop table if exists public.audit_events, public.records, public.invitations, public.memberships, public.profiles, public.organisations cascade;
drop schema if exists private cascade;
drop type if exists public.app_role;
