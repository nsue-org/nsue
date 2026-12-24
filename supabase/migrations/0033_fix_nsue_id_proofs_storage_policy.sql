-- 0033: Fix shadowed column reference (w.name -> storage.objects.name) in
-- nsue-id-proofs insert policy from migration 0020.

drop policy if exists "Public can upload ID payment proofs into workspace folder" on storage.objects;
create policy "Public can upload ID payment proofs into workspace folder"
  on storage.objects for insert
  to anon, authenticated
  with check (
    bucket_id = 'nsue-id-proofs'
    and exists (
      select 1 from public.workspaces w
      where w.id = case
        when split_part(storage.objects.name, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          then split_part(storage.objects.name, '/', 1)::uuid
        else null
      end
    )
  );
