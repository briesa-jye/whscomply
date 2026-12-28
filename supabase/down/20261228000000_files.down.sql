-- Takes the file rules off again. The bucket and anything in it is left in place so nothing is lost.
drop policy if exists "company files: read" on storage.objects;
drop policy if exists "company files: add" on storage.objects;
drop function if exists private.can_see_file(text);
drop function if exists private.file_org(text);
