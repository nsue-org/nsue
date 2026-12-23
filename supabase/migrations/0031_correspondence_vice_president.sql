-- Migration 0031: Allow Vice President to draft and submit official letters
-- VP letters start as draft, move to pending_approval with NO stamp and NO Pres/GS signatures,
-- and remain pending until BOTH the President and General Secretary approve them.

-- 1. Role helper functions
create or replace function public.is_vice_president(ws_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.executive_assignments ea
    where ea.workspace_id = ws_id
      and ea.user_id = auth.uid()
      and ea.is_active = true
      and (ea.role = 'vice_president' or ea.position_title = 'Vice President')
  );
$$;

revoke execute on function public.is_vice_president(uuid) from public, anon;
grant execute on function public.is_vice_president(uuid) to authenticated;

create or replace function public.is_letter_author(ws_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_letter_approver(ws_id) or public.is_vice_president(ws_id);
$$;

revoke execute on function public.is_letter_author(uuid) from public, anon;
grant execute on function public.is_letter_author(uuid) to authenticated;

-- 2. Allow President, General Secretary, and Vice President to allocate reference numbers
create or replace function public.next_letter_reference_number(
  ws_id uuid,
  p_session_code text default '26/27'
)
returns table (sequence_number integer, reference_number text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_seq integer;
  v_clean_session text;
begin
  if not public.is_letter_author(ws_id) then
    raise exception 'Only the President, General Secretary, or Vice President can allocate an official letter reference number.';
  end if;

  v_clean_session := coalesce(nullif(trim(p_session_code), ''), '26/27');

  insert into public.letter_sequences (workspace_id, session_code, last_sequence, updated_at)
  values (ws_id, v_clean_session, 101, now())
  on conflict (workspace_id, session_code)
  do update set
    last_sequence = public.letter_sequences.last_sequence + 1,
    updated_at = now()
  returning last_sequence into v_seq;

  return query select v_seq, (v_seq::text || '-NSUE-' || v_clean_session);
end;
$$;

-- 3. Update official_letters RLS policies
drop policy if exists "Authorized executives can view official letters" on public.official_letters;
create policy "Authorized executives can view official letters"
  on public.official_letters for select
  to authenticated
  using (
    public.is_general_secretary(workspace_id)
    or public.is_president(workspace_id)
    or (public.is_vice_president(workspace_id) and created_by = auth.uid())
  );

drop policy if exists "General Secretary or President can create draft letters" on public.official_letters;
create policy "Authorized authors can create draft letters"
  on public.official_letters for insert
  to authenticated
  with check (
    status = 'draft'
    and is_locked = false
    and (
      public.is_letter_approver(workspace_id)
      or (
        public.is_vice_president(workspace_id)
        and created_by = auth.uid()
        and include_stamp = false
        and president_approved_by is null
        and president_approved_at is null
        and gs_approved_by is null
        and gs_approved_at is null
      )
    )
  );

drop policy if exists "Approvers can update unlocked letters" on public.official_letters;
create policy "Approvers can update unlocked letters"
  on public.official_letters for update
  to authenticated
  using (
    (
      public.is_letter_approver(workspace_id)
      and (is_locked = false or pdf_storage_path is null)
    )
    or (
      public.is_vice_president(workspace_id)
      and created_by = auth.uid()
      and is_locked = false
      and status in ('draft', 'rejected')
    )
  )
  with check (
    public.is_letter_approver(workspace_id)
    or (
      public.is_vice_president(workspace_id)
      and created_by = auth.uid()
      and is_locked = false
      and status in ('draft', 'pending_approval')
      and include_stamp = false
      and president_approved_by is null
      and president_approved_at is null
      and gs_approved_by is null
      and gs_approved_at is null
    )
  );

drop policy if exists "Creator approvers can delete unlocked draft letters" on public.official_letters;
create policy "Authorized authors can delete unlocked draft letters"
  on public.official_letters for delete
  to authenticated
  using (
    status = 'draft'
    and is_locked = false
    and (
      public.is_letter_approver(workspace_id)
      or (public.is_vice_president(workspace_id) and created_by = auth.uid())
    )
  );

-- 4. Update letter_audit_logs RLS policies
drop policy if exists "Approvers can read letter audit logs" on public.letter_audit_logs;
create policy "Authorized authors can read letter audit logs"
  on public.letter_audit_logs for select
  to authenticated
  using (
    public.is_letter_approver(workspace_id)
    or (
      public.is_vice_president(workspace_id)
      and exists (
        select 1
        from public.official_letters ol
        where ol.id = letter_id
          and ol.created_by = auth.uid()
      )
    )
  );

drop policy if exists "Approvers can append letter audit logs" on public.letter_audit_logs;
create policy "Authorized authors can append letter audit logs"
  on public.letter_audit_logs for insert
  to authenticated
  with check (
    public.is_letter_author(workspace_id)
  );

-- 5. Allow Vice President to download archived PDFs of their own approved letters
drop policy if exists "Approvers can read archived letter PDFs" on storage.objects;
create policy "Authorized authors can read archived letter PDFs"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'official-letters'
    and split_part(name, '/', 1) ~* '^[0-9a-f-]{36}$'
    and (
      public.is_letter_approver(split_part(name, '/', 1)::uuid)
      or (
        public.is_vice_president(split_part(name, '/', 1)::uuid)
        and split_part(name, '/', 2) ~* '^[0-9a-f-]{36}$'
        and exists (
          select 1
          from public.official_letters ol
          where ol.id = split_part(name, '/', 2)::uuid
            and ol.created_by = auth.uid()
        )
      )
    )
  );
