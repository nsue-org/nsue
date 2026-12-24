-- 0036: Allow public (anon and authenticated, member or non-member) uploads
-- into valid workspace folders of the private nsue-id-proofs bucket without
-- triggering public.workspaces SELECT RLS (which calls is_workspace_member,
-- revoked from anon in migration 0005).

create or replace function public.is_valid_nsue_workspace_path(p_path text)
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
  select case
    when split_part(p_path, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then exists (
        select 1
        from public.workspaces w
        where w.id = split_part(p_path, '/', 1)::uuid
      )
    else false
  end;
$$;

revoke all on function public.is_valid_nsue_workspace_path(text) from public;
grant execute on function public.is_valid_nsue_workspace_path(text) to anon, authenticated;

drop policy if exists "Public can upload ID payment proofs into workspace folder" on storage.objects;
create policy "Public can upload ID payment proofs into workspace folder"
  on storage.objects for insert
  to anon, authenticated
  with check (
    bucket_id = 'nsue-id-proofs'
    and public.is_valid_nsue_workspace_path(storage.objects.name)
  );
