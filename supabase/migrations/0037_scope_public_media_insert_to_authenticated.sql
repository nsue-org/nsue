-- 0037: Scope "PRO and leadership can upload to nsue-public-media" to authenticated
-- instead of public so anonymous uploads to nsue-id-proofs do not trigger
-- workspaces SELECT RLS (which calls is_workspace_member, revoked from anon).

drop policy if exists "PRO and leadership can upload to nsue-public-media" on storage.objects;
create policy "PRO and leadership can upload to nsue-public-media"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'nsue-public-media'
    and exists (
      select 1
      from public.workspaces w
      where public.can_publish_public_website(w.id)
    )
  );
