-- 0032: idcard.nsue.org Multi-Stage Portal, Role Assignments, Merch Catalog,
-- Membership Tiers (Normal/Honorary), Print Batches, Audit Events & Correction Loop

-- 1. Settings per workspace (fees, currency, InstaPay info, bundles)
create table if not exists public.id_card_settings (
  workspace_id uuid primary key references public.workspaces(id) on delete cascade,
  currency text not null default 'EGP',
  normal_card_fee numeric(10,2) not null default 100 check (normal_card_fee >= 0),
  honorary_card_fee numeric(10,2) not null default 150 check (honorary_card_fee >= 0),
  instapay_handle text not null default 'nsue@instapay',
  instapay_account_name text not null default 'Nigerian Students'' Union in Egypt',
  instapay_phone text not null default '',
  instapay_note text not null default 'Send the exact total via InstaPay, take a screenshot of your confirmation, then return here to upload it. Your progress is saved automatically.',
  pin_bundle_enabled boolean not null default true,
  pin_bundle_price numeric(10,2) default null,
  applications_open boolean not null default true,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

-- 2. Stage Role Assignments (General Secretary appoints any executive to any role)
create table if not exists public.id_card_role_assignments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  portal_role text not null check (portal_role in ('admin', 'intake', 'verifier', 'finance', 'printer', 'delivery')),
  is_active boolean not null default true,
  assigned_by uuid references auth.users(id) on delete set null,
  assigned_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, user_id, portal_role)
);

create index if not exists idx_id_card_role_assignments_ws_user
  on public.id_card_role_assignments (workspace_id, user_id)
  where is_active = true;

-- 3. Merch Catalog (pins, t-shirts, caps)
create table if not exists public.id_card_merch_catalog (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  category text not null check (category in ('pin', 'tshirt', 'cap')),
  slug text not null,
  name text not null,
  variant_label text not null default '',
  description text not null default '',
  price numeric(10,2) not null default 0 check (price >= 0),
  available_sizes text[] not null default '{}',
  image_url text not null,
  hero_image_url text,
  badge text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  stock_qty integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, slug)
);

create index if not exists idx_id_card_merch_catalog_ws_cat
  on public.id_card_merch_catalog (workspace_id, category, sort_order)
  where is_active = true;

-- 4. Print Batches
create table if not exists public.id_card_print_batches (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  batch_code text not null unique,
  card_count integer not null default 0,
  normal_count integer not null default 0,
  honorary_count integer not null default 0,
  status text not null default 'created' check (status in ('created', 'printed')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  printed_at timestamptz
);

-- 5. Extend public.id_card_applications safely (preserving all Phase B columns)
alter table public.id_card_applications
  add column if not exists name_english text,
  add column if not exists name_arabic text,
  add column if not exists faculty text,
  add column if not exists department text,
  add column if not exists date_of_birth date,
  add column if not exists passport_number text,
  add column if not exists membership_tier text not null default 'normal' check (membership_tier in ('normal', 'honorary')),
  add column if not exists card_fee numeric(10,2) not null default 100,
  add column if not exists merch_total numeric(10,2) not null default 0,
  add column if not exists total_amount numeric(10,2) not null default 100,
  add column if not exists currency text not null default 'EGP',
  add column if not exists profile_photo_path text,
  add column if not exists eligibility_doc_path text,
  add column if not exists draft_id text,
  add column if not exists workflow_stage text not null default 'intake_review'
    check (workflow_stage in (
      'intake_review',
      'eligibility_review',
      'payment_review',
      'print_queue',
      'ready_for_delivery',
      'delivered',
      'needs_correction',
      'rejected'
    )),
  add column if not exists correction_return_stage text,
  add column if not exists correction_reason text,
  add column if not exists correction_note text,
  add column if not exists correction_fields text[] not null default '{}',
  add column if not exists correction_token text,
  add column if not exists correction_requested_at timestamptz,
  add column if not exists rejection_reason text,
  add column if not exists intake_by uuid references auth.users(id) on delete set null,
  add column if not exists intake_at timestamptz,
  add column if not exists eligibility_by uuid references auth.users(id) on delete set null,
  add column if not exists eligibility_at timestamptz,
  add column if not exists finance_by uuid references auth.users(id) on delete set null,
  add column if not exists finance_at timestamptz,
  add column if not exists printed_by uuid references auth.users(id) on delete set null,
  add column if not exists printed_at timestamptz,
  add column if not exists delivered_by uuid references auth.users(id) on delete set null,
  add column if not exists delivered_at timestamptz,
  add column if not exists print_batch_id uuid references public.id_card_print_batches(id) on delete set null;

create index if not exists idx_id_card_apps_ws_stage_created
  on public.id_card_applications (workspace_id, workflow_stage, created_at desc);

create index if not exists idx_id_card_apps_ws_batch
  on public.id_card_applications (print_batch_id)
  where print_batch_id is not null;

-- Backfill existing records gently where name_english is null
update public.id_card_applications
set name_english = full_name,
    card_fee = coalesce(card_fee_egp, 100),
    total_amount = coalesce(card_fee_egp, 100)
where name_english is null;

-- 6. Merch Order Items
create table if not exists public.id_card_order_items (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  application_id uuid not null references public.id_card_applications(id) on delete cascade,
  merch_item_id uuid references public.id_card_merch_catalog(id) on delete set null,
  category text not null check (category in ('pin', 'tshirt', 'cap')),
  item_name text not null,
  variant_label text not null default '',
  selected_size text,
  quantity integer not null default 1 check (quantity > 0 and quantity <= 20),
  unit_price numeric(10,2) not null default 0 check (unit_price >= 0),
  image_url text,
  created_at timestamptz not null default now()
);

create index if not exists idx_id_card_order_items_app
  on public.id_card_order_items (application_id);

-- 7. Audit Events Log
create table if not exists public.id_card_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  application_id uuid not null references public.id_card_applications(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  actor_name text not null default 'System',
  from_stage text,
  to_stage text,
  action text not null,
  note text,
  created_at timestamptz not null default now()
);

create index if not exists idx_id_card_events_app_created
  on public.id_card_events (application_id, created_at desc);

-- 8. Role Helper Functions (SECURITY DEFINER, strict search_path)
create or replace function public.is_id_card_admin(ws_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (
    exists (
      select 1 from public.executive_assignments ea
      where ea.workspace_id = ws_id
        and ea.user_id = auth.uid()
        and ea.is_active = true
        and (
          ea.role = 'general_secretary'
          or ea.position_title = 'General Secretary'
        )
    )
    or exists (
      select 1 from public.id_card_role_assignments ra
      where ra.workspace_id = ws_id
        and ra.user_id = auth.uid()
        and ra.is_active = true
        and ra.portal_role = 'admin'
    )
  );
$$;

revoke execute on function public.is_id_card_admin(uuid) from public, anon;
grant execute on function public.is_id_card_admin(uuid) to authenticated;

create or replace function public.has_id_card_role(ws_id uuid, p_role text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (
    public.is_id_card_admin(ws_id)
    or exists (
      select 1 from public.id_card_role_assignments ra
      where ra.workspace_id = ws_id
        and ra.user_id = auth.uid()
        and ra.is_active = true
        and ra.portal_role = p_role
    )
  );
$$;

revoke execute on function public.has_id_card_role(uuid, text) from public, anon;
grant execute on function public.has_id_card_role(uuid, text) to authenticated;

-- Update existing helper so appointed portal executives can read/manage records & private files
create or replace function public.can_manage_id_cards(ws_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (
    public.is_id_card_admin(ws_id)
    or exists (
      select 1 from public.id_card_role_assignments ra
      where ra.workspace_id = ws_id
        and ra.user_id = auth.uid()
        and ra.is_active = true
    )
  );
$$;

revoke execute on function public.can_manage_id_cards(uuid) from public, anon;
grant execute on function public.can_manage_id_cards(uuid) to authenticated;

-- 9. Public storage bucket for admin-uploaded merch mockup images (e.g., future T-shirt variants)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'nsue-merch-media',
  'nsue-merch-media',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = true,
    file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "Public can read merch mockup images" on storage.objects;
create policy "Public can read merch mockup images"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'nsue-merch-media');

drop policy if exists "ID card admin can upload merch mockup images" on storage.objects;
create policy "ID card admin can upload merch mockup images"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'nsue-merch-media'
    and split_part(name, '/', 1) ~* '^[0-9a-f-]{36}$'
    and public.is_id_card_admin(split_part(name, '/', 1)::uuid)
  );

drop policy if exists "ID card admin can delete merch mockup images" on storage.objects;
create policy "ID card admin can delete merch mockup images"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'nsue-merch-media'
    and split_part(name, '/', 1) ~* '^[0-9a-f-]{36}$'
    and public.is_id_card_admin(split_part(name, '/', 1)::uuid)
  );

-- 10. Enable RLS & Policies on New Tables
alter table public.id_card_settings enable row level security;
alter table public.id_card_role_assignments enable row level security;
alter table public.id_card_merch_catalog enable row level security;
alter table public.id_card_print_batches enable row level security;
alter table public.id_card_order_items enable row level security;
alter table public.id_card_events enable row level security;

-- id_card_settings
drop policy if exists "ID card team can view settings" on public.id_card_settings;
create policy "ID card team can view settings"
  on public.id_card_settings for select
  to authenticated
  using (public.can_manage_id_cards(workspace_id));

drop policy if exists "ID card admin can manage settings" on public.id_card_settings;
create policy "ID card admin can manage settings"
  on public.id_card_settings for all
  to authenticated
  using (public.is_id_card_admin(workspace_id))
  with check (public.is_id_card_admin(workspace_id));

-- id_card_role_assignments
drop policy if exists "Executives can read own ID card role or admin all" on public.id_card_role_assignments;
create policy "Executives can read own ID card role or admin all"
  on public.id_card_role_assignments for select
  to authenticated
  using (
    user_id = auth.uid()
    or public.is_id_card_admin(workspace_id)
  );

drop policy if exists "ID card admin can manage role assignments" on public.id_card_role_assignments;
create policy "ID card admin can manage role assignments"
  on public.id_card_role_assignments for all
  to authenticated
  using (public.is_id_card_admin(workspace_id))
  with check (public.is_id_card_admin(workspace_id));

-- id_card_merch_catalog
drop policy if exists "Public can view active merch catalog" on public.id_card_merch_catalog;
create policy "Public can view active merch catalog"
  on public.id_card_merch_catalog for select
  to anon, authenticated
  using (is_active = true or public.is_id_card_admin(workspace_id));

drop policy if exists "ID card admin can manage merch catalog" on public.id_card_merch_catalog;
create policy "ID card admin can manage merch catalog"
  on public.id_card_merch_catalog for all
  to authenticated
  using (public.is_id_card_admin(workspace_id))
  with check (public.is_id_card_admin(workspace_id));

-- id_card_print_batches
drop policy if exists "ID card team can view print batches" on public.id_card_print_batches;
create policy "ID card team can view print batches"
  on public.id_card_print_batches for select
  to authenticated
  using (public.can_manage_id_cards(workspace_id));

drop policy if exists "Printer or admin can manage print batches" on public.id_card_print_batches;
create policy "Printer or admin can manage print batches"
  on public.id_card_print_batches for all
  to authenticated
  using (public.has_id_card_role(workspace_id, 'printer'))
  with check (public.has_id_card_role(workspace_id, 'printer'));

-- id_card_order_items
drop policy if exists "ID card team can view order items" on public.id_card_order_items;
create policy "ID card team can view order items"
  on public.id_card_order_items for select
  to authenticated
  using (public.can_manage_id_cards(workspace_id));

drop policy if exists "ID card admin can manage order items" on public.id_card_order_items;
create policy "ID card admin can manage order items"
  on public.id_card_order_items for all
  to authenticated
  using (public.is_id_card_admin(workspace_id))
  with check (public.is_id_card_admin(workspace_id));

-- id_card_events
drop policy if exists "ID card team can view audit events" on public.id_card_events;
create policy "ID card team can view audit events"
  on public.id_card_events for select
  to authenticated
  using (public.can_manage_id_cards(workspace_id));

drop policy if exists "ID card team can append audit events" on public.id_card_events;
create policy "ID card team can append audit events"
  on public.id_card_events for insert
  to authenticated
  with check (public.can_manage_id_cards(workspace_id));

-- 11. Public Config RPC (safe settings + active merch items)
create or replace function public.get_nsue_id_card_public_config()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_ws_id uuid;
  v_settings public.id_card_settings%rowtype;
  v_merch jsonb;
begin
  select s.workspace_id into v_ws_id
  from public.public_site_settings s
  limit 1;

  if v_ws_id is null then
    select w.id into v_ws_id from public.workspaces w order by w.created_at asc limit 1;
  end if;

  if v_ws_id is null then
    return jsonb_build_object('error', 'Workspace not configured');
  end if;

  select * into v_settings
  from public.id_card_settings
  where workspace_id = v_ws_id;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', m.id,
      'category', m.category,
      'slug', m.slug,
      'name', m.name,
      'variant_label', m.variant_label,
      'description', m.description,
      'price', m.price,
      'available_sizes', m.available_sizes,
      'image_url', m.image_url,
      'hero_image_url', m.hero_image_url,
      'badge', m.badge,
      'sort_order', m.sort_order,
      'stock_qty', m.stock_qty
    ) order by m.category asc, m.sort_order asc, m.created_at asc
  ), '[]'::jsonb)
  into v_merch
  from public.id_card_merch_catalog m
  where m.workspace_id = v_ws_id
    and m.is_active = true;

  return jsonb_build_object(
    'workspace_id', v_ws_id,
    'settings', jsonb_build_object(
      'currency', coalesce(v_settings.currency, 'EGP'),
      'normal_card_fee', coalesce(v_settings.normal_card_fee, 100),
      'honorary_card_fee', coalesce(v_settings.honorary_card_fee, 150),
      'instapay_handle', coalesce(v_settings.instapay_handle, 'nsue@instapay'),
      'instapay_account_name', coalesce(v_settings.instapay_account_name, 'Nigerian Students'' Union in Egypt'),
      'instapay_phone', coalesce(v_settings.instapay_phone, ''),
      'instapay_note', coalesce(v_settings.instapay_note, 'Send the exact total via InstaPay, take a screenshot of your confirmation, then return here to upload it. Your progress is saved automatically.'),
      'pin_bundle_enabled', coalesce(v_settings.pin_bundle_enabled, true),
      'pin_bundle_price', v_settings.pin_bundle_price,
      'applications_open', coalesce(v_settings.applications_open, true)
    ),
    'merch', v_merch
  );
end;
$$;

revoke all on function public.get_nsue_id_card_public_config() from public;
grant execute on function public.get_nsue_id_card_public_config() to anon, authenticated;

-- 12. Atomic Server-Validated Application Submission RPC
create or replace function public.create_nsue_id_card_application_v2(
  p_workspace_id uuid,
  p_reference_code text,
  p_name_english text,
  p_name_arabic text,
  p_email text,
  p_phone text,
  p_university text,
  p_faculty text,
  p_department text,
  p_date_of_birth date,
  p_passport_number text,
  p_membership_tier text,
  p_profile_photo_path text,
  p_eligibility_doc_path text,
  p_payment_mode text,
  p_instapay_reference text,
  p_proof_storage_path text,
  p_draft_id text,
  p_merch_items jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_settings public.id_card_settings%rowtype;
  v_tier text := case when p_membership_tier = 'honorary' then 'honorary' else 'normal' end;
  v_currency text;
  v_card_fee numeric(10,2);
  v_merch_total numeric(10,2) := 0;
  v_pin_count integer := 0;
  v_pin_subtotal numeric(10,2) := 0;
  v_total numeric(10,2);
  v_mode text := case when p_payment_mode = 'pay_now_instapay' then 'pay_now_instapay' else 'pay_later' end;
  v_pay_status text;
  v_app_id uuid;
  v_item jsonb;
  v_cat_row public.id_card_merch_catalog%rowtype;
  v_qty integer;
  v_size text;
  v_selected_items jsonb := '[]'::jsonb;
  v_passport_clean text := upper(trim(coalesce(p_passport_number, '')));
  v_passport_last4 text;
  v_open boolean := true;
begin
  select * into v_settings
  from public.id_card_settings
  where workspace_id = p_workspace_id;

  v_open := coalesce(v_settings.applications_open, true);
  if not v_open then
    raise exception 'ID card applications are currently closed.';
  end if;

  v_currency := coalesce(v_settings.currency, 'EGP');
  v_card_fee := case
    when v_tier = 'honorary' then coalesce(v_settings.honorary_card_fee, 150)
    else coalesce(v_settings.normal_card_fee, 100)
  end;

  v_pay_status := case
    when v_mode = 'pay_now_instapay' and (
      nullif(trim(coalesce(p_proof_storage_path, '')), '') is not null
      or nullif(trim(coalesce(p_instapay_reference, '')), '') is not null
    ) then 'Proof Submitted'
    else 'Awaiting Payment'
  end;

  v_passport_last4 := case
    when length(v_passport_clean) >= 4 then right(v_passport_clean, 4)
    else v_passport_clean
  end;

  -- Compute merch totals strictly from DB catalog prices
  if p_merch_items is not null and jsonb_typeof(p_merch_items) = 'array' then
    for v_item in select * from jsonb_array_elements(p_merch_items) loop
      select * into v_cat_row
      from public.id_card_merch_catalog m
      where m.id = (v_item->>'merch_item_id')::uuid
        and m.workspace_id = p_workspace_id
        and m.is_active = true;

      if v_cat_row.id is not null then
        v_qty := greatest(1, least(10, coalesce((v_item->>'quantity')::integer, 1)));
        v_size := nullif(trim(coalesce(v_item->>'selected_size', '')), '');
        v_merch_total := v_merch_total + (v_cat_row.price * v_qty);
        if v_cat_row.category = 'pin' then
          v_pin_count := v_pin_count + v_qty;
          v_pin_subtotal := v_pin_subtotal + (v_cat_row.price * v_qty);
        end if;
        v_selected_items := v_selected_items || jsonb_build_object(
          'merch_item_id', v_cat_row.id,
          'category', v_cat_row.category,
          'item_name', v_cat_row.name,
          'variant_label', v_cat_row.variant_label,
          'selected_size', v_size,
          'quantity', v_qty,
          'unit_price', v_cat_row.price,
          'image_url', v_cat_row.image_url
        );
      end if;
    end loop;
  end if;

  -- Apply optional all-3-pins bundle price if configured and cheaper
  if coalesce(v_settings.pin_bundle_enabled, false)
     and v_settings.pin_bundle_price is not null
     and v_pin_count >= 3
     and v_settings.pin_bundle_price < v_pin_subtotal then
    v_merch_total := (v_merch_total - v_pin_subtotal) + v_settings.pin_bundle_price
      + greatest(0, v_pin_count - 3) * (v_pin_subtotal / greatest(1, v_pin_count));
  end if;

  v_merch_total := round(v_merch_total, 2);
  v_total := round(v_card_fee + v_merch_total, 2);

  insert into public.id_card_applications (
    workspace_id,
    reference_code,
    full_name,
    name_english,
    name_arabic,
    email,
    phone,
    university,
    faculty,
    department,
    faculty_or_level,
    date_of_birth,
    passport_number,
    passport_or_iqama_last4,
    membership_tier,
    card_fee_egp,
    card_fee,
    merch_total,
    total_amount,
    currency,
    profile_photo_path,
    eligibility_doc_path,
    payment_mode,
    instapay_reference,
    proof_storage_path,
    draft_id,
    payment_status,
    card_status,
    workflow_stage
  ) values (
    p_workspace_id,
    upper(trim(p_reference_code)),
    trim(p_name_english),
    trim(p_name_english),
    nullif(trim(coalesce(p_name_arabic, '')), ''),
    lower(trim(p_email)),
    nullif(trim(coalesce(p_phone, '')), ''),
    trim(p_university),
    nullif(trim(coalesce(p_faculty, '')), ''),
    nullif(trim(coalesce(p_department, '')), ''),
    concat_ws(' — ', nullif(trim(coalesce(p_faculty, '')), ''), nullif(trim(coalesce(p_department, '')), '')),
    p_date_of_birth,
    nullif(v_passport_clean, ''),
    nullif(v_passport_last4, ''),
    v_tier,
    v_card_fee,
    v_card_fee,
    v_merch_total,
    v_total,
    v_currency,
    nullif(trim(coalesce(p_profile_photo_path, '')), ''),
    nullif(trim(coalesce(p_eligibility_doc_path, '')), ''),
    v_mode,
    nullif(trim(coalesce(p_instapay_reference, '')), ''),
    nullif(trim(coalesce(p_proof_storage_path, '')), ''),
    nullif(trim(coalesce(p_draft_id, '')), ''),
    v_pay_status,
    'Registered',
    'intake_review'
  ) returning id into v_app_id;

  -- Insert order items
  for v_item in select * from jsonb_array_elements(v_selected_items) loop
    insert into public.id_card_order_items (
      workspace_id,
      application_id,
      merch_item_id,
      category,
      item_name,
      variant_label,
      selected_size,
      quantity,
      unit_price,
      image_url
    ) values (
      p_workspace_id,
      v_app_id,
      (v_item->>'merch_item_id')::uuid,
      v_item->>'category',
      v_item->>'item_name',
      coalesce(v_item->>'variant_label', ''),
      nullif(v_item->>'selected_size', ''),
      (v_item->>'quantity')::integer,
      (v_item->>'unit_price')::numeric,
      v_item->>'image_url'
    );
  end loop;

  -- Log initial event
  insert into public.id_card_events (
    workspace_id,
    application_id,
    actor_name,
    from_stage,
    to_stage,
    action,
    note
  ) values (
    p_workspace_id,
    v_app_id,
    trim(p_name_english),
    null,
    'intake_review',
    'submitted',
    case
      when v_mode = 'pay_now_instapay' and v_pay_status = 'Proof Submitted'
        then format('Application submitted (%s tier, %s %s total) with InstaPay proof.', v_tier, v_total, v_currency)
      else format('Application submitted (%s tier, %s %s total) — awaiting payment.', v_tier, v_total, v_currency)
    end
  );

  return jsonb_build_object(
    'id', v_app_id,
    'reference_code', upper(trim(p_reference_code)),
    'name_english', trim(p_name_english),
    'name_arabic', nullif(trim(coalesce(p_name_arabic, '')), ''),
    'university', trim(p_university),
    'membership_tier', v_tier,
    'card_fee', v_card_fee,
    'merch_total', v_merch_total,
    'total_amount', v_total,
    'currency', v_currency,
    'payment_mode', v_mode,
    'payment_status', v_pay_status,
    'workflow_stage', 'intake_review',
    'items', v_selected_items,
    'created_at', now()
  );
end;
$$;

revoke all on function public.create_nsue_id_card_application_v2(
  uuid, text, text, text, text, text, text, text, text, date, text, text, text, text, text, text, text, text, jsonb
) from public;
grant execute on function public.create_nsue_id_card_application_v2(
  uuid, text, text, text, text, text, text, text, text, date, text, text, text, text, text, text, text, text, jsonb
) to anon, authenticated;

-- 13. Safe Public Status Lookup RPC (NEVER returns passport_number!)
create or replace function public.lookup_nsue_id_card_status(
  p_reference_code text,
  p_email text
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_app public.id_card_applications%rowtype;
  v_items jsonb;
begin
  select * into v_app
  from public.id_card_applications a
  where upper(trim(a.reference_code)) = upper(trim(coalesce(p_reference_code, '')))
    and lower(trim(a.email)) = lower(trim(coalesce(p_email, '')))
  limit 1;

  if v_app.id is null then
    return null;
  end if;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'category', oi.category,
      'item_name', oi.item_name,
      'variant_label', oi.variant_label,
      'selected_size', oi.selected_size,
      'quantity', oi.quantity,
      'unit_price', oi.unit_price,
      'image_url', oi.image_url
    ) order by oi.created_at asc
  ), '[]'::jsonb)
  into v_items
  from public.id_card_order_items oi
  where oi.application_id = v_app.id;

  return jsonb_build_object(
    'id', v_app.id,
    'workspace_id', v_app.workspace_id,
    'reference_code', v_app.reference_code,
    'name_english', coalesce(v_app.name_english, v_app.full_name),
    'name_arabic', v_app.name_arabic,
    'university', v_app.university,
    'faculty', v_app.faculty,
    'department', v_app.department,
    'membership_tier', v_app.membership_tier,
    'card_fee', coalesce(v_app.card_fee, v_app.card_fee_egp, 100),
    'merch_total', coalesce(v_app.merch_total, 0),
    'total_amount', coalesce(v_app.total_amount, v_app.card_fee_egp, 100),
    'currency', coalesce(v_app.currency, 'EGP'),
    'payment_mode', v_app.payment_mode,
    'payment_status', v_app.payment_status,
    'instapay_reference', v_app.instapay_reference,
    'workflow_stage', v_app.workflow_stage,
    'correction_reason', case when v_app.workflow_stage = 'needs_correction' then v_app.correction_reason else null end,
    'correction_note', case when v_app.workflow_stage = 'needs_correction' then v_app.correction_note else null end,
    'correction_fields', case when v_app.workflow_stage = 'needs_correction' then v_app.correction_fields else '{}'::text[] end,
    'correction_token', case when v_app.workflow_stage = 'needs_correction' then v_app.correction_token else null end,
    'rejection_reason', case when v_app.workflow_stage = 'rejected' then v_app.rejection_reason else null end,
    'items', v_items,
    'created_at', v_app.created_at,
    'updated_at', v_app.updated_at
  );
end;
$$;

revoke all on function public.lookup_nsue_id_card_status(text, text) from public;
grant execute on function public.lookup_nsue_id_card_status(text, text) to anon, authenticated;

-- 14. Targeted Correction Resubmission RPC (drops back into flagging executive's stage!)
create or replace function public.resubmit_nsue_id_card_correction(
  p_reference_code text,
  p_correction_token text,
  p_profile_photo_path text default null,
  p_eligibility_doc_path text default null,
  p_proof_storage_path text default null,
  p_instapay_reference text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_app public.id_card_applications%rowtype;
  v_return_stage text;
begin
  select * into v_app
  from public.id_card_applications a
  where upper(trim(a.reference_code)) = upper(trim(coalesce(p_reference_code, '')))
    and a.workflow_stage = 'needs_correction'
    and a.correction_token is not null
    and a.correction_token = trim(coalesce(p_correction_token, ''))
  limit 1;

  if v_app.id is null then
    return null;
  end if;

  v_return_stage := coalesce(nullif(v_app.correction_return_stage, ''), 'intake_review');

  update public.id_card_applications
  set profile_photo_path = coalesce(nullif(trim(coalesce(p_profile_photo_path, '')), ''), profile_photo_path),
      eligibility_doc_path = coalesce(nullif(trim(coalesce(p_eligibility_doc_path, '')), ''), eligibility_doc_path),
      proof_storage_path = coalesce(nullif(trim(coalesce(p_proof_storage_path, '')), ''), proof_storage_path),
      instapay_reference = coalesce(nullif(trim(coalesce(p_instapay_reference, '')), ''), instapay_reference),
      payment_status = case
        when nullif(trim(coalesce(p_proof_storage_path, '')), '') is not null
             or nullif(trim(coalesce(p_instapay_reference, '')), '') is not null
          then 'Proof Submitted'
        else payment_status
      end,
      workflow_stage = v_return_stage,
      correction_reason = null,
      correction_note = null,
      correction_fields = '{}',
      correction_token = null,
      correction_return_stage = null,
      updated_at = now()
  where id = v_app.id;

  insert into public.id_card_events (
    workspace_id,
    application_id,
    actor_name,
    from_stage,
    to_stage,
    action,
    note
  ) values (
    v_app.workspace_id,
    v_app.id,
    coalesce(v_app.name_english, v_app.full_name),
    'needs_correction',
    v_return_stage,
    'correction_resubmitted',
    format('Applicant re-uploaded requested correction(s). Returned to %s.', v_return_stage)
  );

  return jsonb_build_object(
    'ok', true,
    'reference_code', v_app.reference_code,
    'workflow_stage', v_return_stage
  );
end;
$$;

revoke all on function public.resubmit_nsue_id_card_correction(text, text, text, text, text, text) from public;
grant execute on function public.resubmit_nsue_id_card_correction(text, text, text, text, text, text) to anon, authenticated;

-- 15. Seed default settings & real merch mockups from /Union merch mockup/ for every workspace
insert into public.id_card_settings (workspace_id)
select w.id from public.workspaces w
on conflict (workspace_id) do nothing;

insert into public.id_card_merch_catalog (
  workspace_id, category, slug, name, variant_label, description, price, available_sizes, image_url, hero_image_url, badge, sort_order, is_active
)
select
  w.id,
  v.category,
  v.slug,
  v.name,
  v.variant_label,
  v.description,
  v.price,
  v.available_sizes,
  v.image_url,
  v.hero_image_url,
  v.badge,
  v.sort_order,
  true
from public.workspaces w
cross join (values
  (
    'pin', 'pin-official-crest', 'Official NSUE Crest Pin', 'Crest Edition',
    'Button lapel pin featuring the NSUE seal, Nigeria map, and motto.',
    25::numeric, '{}'::text[],
    '/Union merch mockup/PIn Variant 1.png',
    '/Union merch mockup/Pin Mockup.jpeg',
    'Most Popular', 1
  ),
  (
    'pin', 'pin-nigeria-map', 'Nigeria Map NSUE Pin', 'Map Edition',
    'Minimalist green-white-green Nigeria map lapel pin with NSUE lettering.',
    25::numeric, '{}'::text[],
    '/Union merch mockup/Pin Variant 2.png',
    null::text,
    null::text, 2
  ),
  (
    'pin', 'pin-nigerian-flag', 'Nigerian Flag Pin', 'Flag Edition',
    'Classic glossy green-white-green Nigerian flag pin for jackets & bags.',
    20::numeric, '{}'::text[],
    '/Union merch mockup/Pin Variant 3.png',
    null::text,
    null::text, 3
  ),
  (
    'cap', 'cap-black-embroidered', 'NSUE Embroidered Cap', 'Stealth Black',
    'Structured black baseball cap with full-color embroidered NSUE crest.',
    120::numeric, '{}'::text[],
    '/Union merch mockup/Cap Variant 2.jpg',
    '/Union merch mockup/Cap Mockup.png',
    'Best Seller', 1
  ),
  (
    'cap', 'cap-classic-white', 'NSUE Embroidered Cap', 'Classic White',
    'Crisp white curved-brim cap with embroidered NSUE crest.',
    120::numeric, '{}'::text[],
    '/Union merch mockup/Cap Variant 1.jpg',
    '/Union merch mockup/Cap Mockup.png',
    null::text, 2
  ),
  (
    'cap', 'cap-nigerian-green', 'NSUE Embroidered Crest Cap', 'Nigerian Green',
    'Bold emerald green cap with full-color embroidered NSUE crest.',
    120::numeric, '{}'::text[],
    '/Union merch mockup/Cap Variant 3.jpg',
    '/Union merch mockup/Cap Mockup.png',
    'Limited', 3
  ),
  (
    'cap', 'cap-line-white', 'NSUE Line Logo Cap', 'Line Edition — White',
    'Crisp white cap featuring the modern embroidered NSUE oval line patch.',
    120::numeric, '{}'::text[],
    '/Union merch mockup/Cap line Variant 1.png',
    '/Union merch mockup/Cap Mockup.png',
    'New Drop', 4
  ),
  (
    'cap', 'cap-line-black', 'NSUE Line Logo Cap', 'Line Edition — Black',
    'Everyday black cap featuring the modern embroidered NSUE oval line patch.',
    120::numeric, '{}'::text[],
    '/Union merch mockup/Cap line Variant 2.png',
    '/Union merch mockup/Cap Mockup.png',
    'New Drop', 5
  ),
  (
    'tshirt', 'polo-classic-white', 'NSUE Tipped Polo Shirt', 'Classic White',
    'Premium white polo with gold & navy tipped collar, embroidered NSUE crest, and "Be different" script.',
    350::numeric, array['S', 'M', 'L', 'XL', 'XXL']::text[],
    '/Union merch mockup/Shirt Variant 1.jpeg',
    '/Union merch mockup/Shirt Mockup.jpeg',
    'Most Popular', 1
  ),
  (
    'tshirt', 'polo-stealth-black', 'NSUE Tipped Polo Shirt', 'Stealth Black',
    'Sharp black polo with gold & navy tipped collar, embroidered NSUE crest, and "Be different" script.',
    350::numeric, array['S', 'M', 'L', 'XL', 'XXL']::text[],
    '/Union merch mockup/Shirt Variant 2.jpeg',
    '/Union merch mockup/Shirt Mockup.jpeg',
    'Best Seller', 2
  ),
  (
    'tshirt', 'polo-emerald-green', 'NSUE Tipped Polo Shirt', 'Emerald Green',
    'Signature Nigerian green polo with gold & navy tipped collar, embroidered crest, and "Be different" script.',
    350::numeric, array['S', 'M', 'L', 'XL', 'XXL']::text[],
    '/Union merch mockup/Shirt Variant 3.jpeg',
    '/Union merch mockup/Shirt Mockup.jpeg',
    'Signature', 3
  )
) as v(category, slug, name, variant_label, description, price, available_sizes, image_url, hero_image_url, badge, sort_order)
on conflict (workspace_id, slug) do nothing;
