-- 0034: QR verification fields, private ID card print template bucket, and safe verify RPC

alter table public.id_card_applications
  add column if not exists qr_code_value text,
  add column if not exists qr_generated_at timestamptz,
  add column if not exists issued_at timestamptz,
  add column if not exists expires_at timestamptz;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'nsue-id-templates',
  'nsue-id-templates',
  false,
  10485760,
  array['image/png', 'image/svg+xml']
)
on conflict (id) do update
set public = false,
    file_size_limit = 10485760,
    allowed_mime_types = array['image/png', 'image/svg+xml'];

drop policy if exists "Print coordinators can read private ID card templates" on storage.objects;
create policy "Print coordinators can read private ID card templates"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'nsue-id-templates'
    and exists (
      select 1 from public.workspaces w
      where w.id = case
        when split_part(storage.objects.name, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          then split_part(storage.objects.name, '/', 1)::uuid
        else null
      end
      and public.has_id_card_role(w.id, 'printer')
    )
  );

drop policy if exists "ID card admin can upload private ID card templates" on storage.objects;
create policy "ID card admin can upload private ID card templates"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'nsue-id-templates'
    and exists (
      select 1 from public.workspaces w
      where w.id = case
        when split_part(storage.objects.name, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          then split_part(storage.objects.name, '/', 1)::uuid
        else null
      end
      and public.is_id_card_admin(w.id)
    )
  );

create or replace function public.verify_nsue_id_card_qr(
  p_reference_code text
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_app public.id_card_applications%rowtype;
begin
  select * into v_app
  from public.id_card_applications a
  where upper(trim(a.reference_code)) = upper(trim(coalesce(p_reference_code, '')))
  limit 1;

  if v_app.id is null then
    return null;
  end if;

  return jsonb_build_object(
    'reference_code', v_app.reference_code,
    'name_english', coalesce(v_app.name_english, v_app.full_name),
    'name_arabic', v_app.name_arabic,
    'university', v_app.university,
    'faculty', v_app.faculty,
    'department', v_app.department,
    'membership_tier', v_app.membership_tier,
    'workflow_stage', v_app.workflow_stage,
    'is_valid', (
      v_app.workflow_stage in ('print_queue', 'ready_for_delivery', 'delivered')
      and v_app.payment_status = 'Verified by Treasurer'
      and (v_app.expires_at is null or v_app.expires_at > now())
    ),
    'issued_at', v_app.issued_at,
    'expires_at', v_app.expires_at
  );
end;
$$;

revoke all on function public.verify_nsue_id_card_qr(text) from public;
grant execute on function public.verify_nsue_id_card_qr(text) to anon, authenticated;
