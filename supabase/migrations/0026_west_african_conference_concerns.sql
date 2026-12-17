-- Temporary event-specific form for the West African Students' Conference (22 December 2026)
-- Stores student complaints/concerns and suggested solutions for the Social Secretary's Dashboard.

create table if not exists public.west_african_conference_concerns (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  full_name text not null,
  university text not null,
  phone text,
  concern text not null,
  suggested_solution text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_wasc_concerns_workspace_created
  on public.west_african_conference_concerns (workspace_id, created_at desc);

alter table public.west_african_conference_concerns enable row level security;

drop policy if exists "Anyone can submit West African conference concerns" on public.west_african_conference_concerns;
create policy "Anyone can submit West African conference concerns"
  on public.west_african_conference_concerns for insert
  to anon, authenticated
  with check (true);

drop policy if exists "Social Secretary and oversight can view conference concerns" on public.west_african_conference_concerns;
create policy "Social Secretary and oversight can view conference concerns"
  on public.west_african_conference_concerns for select
  to authenticated
  using (
    public.is_oversight_executive(workspace_id)
    or exists (
      select 1
      from public.executive_assignments ea
      where ea.workspace_id = west_african_conference_concerns.workspace_id
        and ea.user_id = auth.uid()
        and ea.is_active = true
        and (
          ea.role in ('president', 'general_secretary')
          or ea.position_title ilike '%Social Secretary%'
          or ea.office_name ilike '%Social Secretary%'
        )
    )
  );

grant insert on public.west_african_conference_concerns to anon, authenticated;
grant select on public.west_african_conference_concerns to authenticated;
