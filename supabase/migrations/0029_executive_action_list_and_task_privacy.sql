-- 0029: Executive Action List Seed + Office-Private Task Visibility (Completed Tasks Public to All)
--
-- Privacy contract for "Executive Task Register":
--   1. Completed / Done tasks are visible to ALL authenticated executives (and appear on the general dashboard).
--   2. Unfinished tasks (Not Started, In Progress, Waiting, Blocked, Deferred) are visible ONLY to:
--        - Active executives belonging to that task's Department / Office (e.g. Financial Secretary & Treasurer share Finance tasks;
--          President & Vice President share Office of the Presidency tasks)
--        - Oversight executives (President, Vice President, General Secretary, Workspace Admins)
--        - The user who created the record
--   3. Other databases are completely unaffected.

-- 1. Helper: does an active executive assignment match a task's Department / Office label?
create or replace function public.office_label_matches_executive(
  p_dept_label text,
  p_office_name text,
  p_position_title text
)
returns boolean
language sql
immutable
as $$
  select (
    (
      (coalesce(p_dept_label, '') ilike '%Presidency%' or coalesce(p_dept_label, '') ilike '%President%')
      and (coalesce(p_office_name, '') ilike '%Presidency%' or coalesce(p_position_title, '') ilike '%President%')
    )
    or (
      (coalesce(p_dept_label, '') ilike '%General Secretar%')
      and (coalesce(p_office_name, '') ilike '%General Secretar%' or coalesce(p_position_title, '') ilike '%General Secretar%')
    )
    or (
      coalesce(p_dept_label, '') ilike '%Education%'
      and (coalesce(p_office_name, '') ilike '%Education%' or coalesce(p_position_title, '') ilike '%Education%')
    )
    or (
      (coalesce(p_dept_label, '') ilike '%Finance%' or coalesce(p_dept_label, '') ilike '%Financial%' or coalesce(p_dept_label, '') ilike '%Treasurer%')
      and (coalesce(p_office_name, '') ilike '%Financial%' or coalesce(p_office_name, '') ilike '%Finance%' or coalesce(p_position_title, '') ilike '%Financial%' or coalesce(p_position_title, '') ilike '%Treasurer%')
    )
    or (
      coalesce(p_dept_label, '') ilike '%International%'
      and (coalesce(p_office_name, '') ilike '%International%' or coalesce(p_position_title, '') ilike '%International%')
    )
    or (
      coalesce(p_dept_label, '') ilike '%Women%'
      and (coalesce(p_office_name, '') ilike '%Women%' or coalesce(p_position_title, '') ilike '%Women%')
    )
    or (
      coalesce(p_dept_label, '') ilike '%Social%'
      and (coalesce(p_office_name, '') ilike '%Social%' or coalesce(p_position_title, '') ilike '%Social%')
    )
    or (
      (coalesce(p_dept_label, '') ilike '%Public Relations%' or coalesce(p_dept_label, '') ~* '\mPRO\M')
      and (coalesce(p_office_name, '') ilike '%Public Relations%' or coalesce(p_office_name, '') ~* '\mPRO\M' or coalesce(p_position_title, '') ~* '\mPRO\M')
    )
    or (
      coalesce(p_dept_label, '') ilike '%Sports%'
      and (coalesce(p_office_name, '') ilike '%Sports%' or coalesce(p_position_title, '') ilike '%Sports%')
    )
  );
$$;

revoke execute on function public.office_label_matches_executive(text, text, text) from public, anon;
grant execute on function public.office_label_matches_executive(text, text, text) to authenticated;

-- 2. Helper: task-level visibility guard for Executive Task Register
create or replace function public.is_task_visible_to_user(
  p_record_id uuid,
  p_workspace_id uuid,
  p_database_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  with task_db as (
    select d.id
    from public.databases d
    where d.id = p_database_id
      and d.title = 'Executive Task Register'
      and d.deleted_at is null
    limit 1
  ),
  status_val as (
    select lower(trim(coalesce(pv.value_text, ''))) as st
    from public.property_values pv
    join public.database_properties dp on dp.id = pv.property_id
    where pv.record_id = p_record_id
      and dp.database_id = p_database_id
      and dp.name = 'Status'
      and dp.deleted_at is null
    limit 1
  ),
  dept_val as (
    select coalesce(pv.value_text, '') as dept
    from public.property_values pv
    join public.database_properties dp on dp.id = pv.property_id
    where pv.record_id = p_record_id
      and dp.database_id = p_database_id
      and dp.name = 'Department / Office'
      and dp.deleted_at is null
    limit 1
  )
  select
    case
      -- Not the Executive Task Register database: do not restrict
      when not exists (select 1 from task_db) then true
      -- Oversight executives (President, VP, General Secretary, Admins) see all tasks
      when public.is_oversight_executive(p_workspace_id) then true
      -- Completed / Done tasks are visible to everyone in the workspace
      when exists (select 1 from status_val where st in ('completed', 'done')) then true
      -- Otherwise, strictly private to executives in the assigned office
      when exists (
        select 1
        from public.executive_assignments ea
        join dept_val dv on true
        where ea.workspace_id = p_workspace_id
          and ea.user_id = auth.uid()
          and ea.is_active = true
          and public.office_label_matches_executive(dv.dept, ea.office_name, ea.position_title)
      ) then true
      else false
    end;
$$;

revoke execute on function public.is_task_visible_to_user(uuid, uuid, uuid) from public, anon;
grant execute on function public.is_task_visible_to_user(uuid, uuid, uuid) to authenticated;

-- 3. Update can_view_record to enforce task privacy alongside existing confidentiality levels
create or replace function public.can_view_record(target_record_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.database_records dr
    where dr.id = target_record_id
      and (
        dr.created_by = auth.uid()
        or (
          dr.deleted_at is null
          and (
            (
              dr.sensitivity_level = 'standard'
              and (public.can_view_database(dr.database_id) or public.can_view_page(dr.page_id))
              and public.is_task_visible_to_user(dr.id, dr.workspace_id, dr.database_id)
            )
            or (
              dr.sensitivity_level = 'women_affairs_private'
              and (
                public.is_oversight_executive(dr.workspace_id)
                or exists (
                  select 1 from public.executive_assignments ea
                  where ea.workspace_id = dr.workspace_id
                    and ea.user_id = auth.uid()
                    and ea.is_active = true
                    and (
                      ea.position_title ilike '%Women Affairs%'
                      or ea.office_name ilike '%Women Affairs%'
                    )
                )
              )
            )
            or (
              dr.sensitivity_level = 'strictly_confidential'
              and (
                public.is_oversight_executive(dr.workspace_id)
                or exists (
                  select 1 from public.executive_assignments ea
                  where ea.workspace_id = dr.workspace_id
                    and ea.user_id = auth.uid()
                    and ea.is_active = true
                    and (
                      'Nigerian Embassy Liaison' = any(ea.committees)
                      or 'Embassy Liaison' = any(ea.committees)
                      or ea.position_title ilike '%Embassy Liaison%'
                    )
                )
              )
            )
          )
        )
      )
  );
$$;

revoke execute on function public.can_view_record(uuid) from public, anon;
grant execute on function public.can_view_record(uuid) to authenticated;

-- 4. Ensure "Deferred" option exists on Status property & idempotently seed all NSUE Executive Action List tasks
do $$
declare
  v_ws_id uuid;
  v_db_id uuid;
  v_creator_id uuid;
  v_title_prop_id uuid;
  v_dept_prop_id uuid;
  v_status_prop_id uuid;
  v_priority_prop_id uuid;
  v_approval_prop_id uuid;
  v_notes_prop_id uuid;
  v_status_config jsonb;
  v_options jsonb;
  v_idx integer := 0;
  v_task record;
  v_page_id uuid;
  v_rec_id uuid;
begin
  -- Find the workspace that owns Executive Task Register
  select d.workspace_id, d.id
    into v_ws_id, v_db_id
  from public.databases d
  where d.title = 'Executive Task Register'
    and d.deleted_at is null
  order by d.created_at asc
  limit 1;

  if v_ws_id is null or v_db_id is null then
    raise notice 'Executive Task Register database not found; skipping task seed.';
    return;
  end if;

  -- Resolve creator user (prefer an active President / GS, else any workspace member)
  select ea.user_id into v_creator_id
  from public.executive_assignments ea
  where ea.workspace_id = v_ws_id
    and ea.is_active = true
    and ea.user_id is not null
  order by case when ea.role = 'president' then 1 when ea.role = 'general_secretary' then 2 else 3 end
  limit 1;

  if v_creator_id is null then
    select wm.user_id into v_creator_id
    from public.workspace_members wm
    where wm.workspace_id = v_ws_id
    limit 1;
  end if;

  -- Resolve property IDs
  select id into v_title_prop_id
  from public.database_properties
  where database_id = v_db_id and deleted_at is null
    and (type = 'title' or name in ('Task Title', 'Task Name'))
  order by case when type = 'title' then 0 else 1 end
  limit 1;

  select id into v_dept_prop_id
  from public.database_properties
  where database_id = v_db_id and deleted_at is null and name = 'Department / Office'
  limit 1;

  select id, config into v_status_prop_id, v_status_config
  from public.database_properties
  where database_id = v_db_id and deleted_at is null and name = 'Status'
  limit 1;

  select id into v_priority_prop_id
  from public.database_properties
  where database_id = v_db_id and deleted_at is null and name = 'Priority'
  limit 1;

  select id into v_approval_prop_id
  from public.database_properties
  where database_id = v_db_id and deleted_at is null and name = 'Approval Status'
  limit 1;

  select id into v_notes_prop_id
  from public.database_properties
  where database_id = v_db_id and deleted_at is null
    and name in ('Task Description', 'Progress Notes', 'Notes')
  order by case when name = 'Task Description' then 0 when name = 'Progress Notes' then 1 else 2 end
  limit 1;

  -- Ensure "Deferred" exists in Status property select options (if options array is configured)
  if v_status_prop_id is not null and jsonb_typeof(coalesce(v_status_config->'options', 'null'::jsonb)) = 'array' then
    v_options := v_status_config->'options';
    if not exists (
      select 1
      from jsonb_array_elements(v_options) opt
      where lower(coalesce(opt->>'name', opt->>'label', opt #>> '{}')) = 'deferred'
    ) then
      update public.database_properties
      set config = jsonb_set(
        coalesce(config, '{}'::jsonb),
        '{options}',
        v_options || jsonb_build_array(jsonb_build_object('id', 'deferred', 'name', 'Deferred', 'color', 'gray'))
      )
      where id = v_status_prop_id;
    end if;
  end if;

  -- Seed all separate office tasks from the Google Doc "Tasks by Office" tables
  for v_task in
    select * from (
      values
        -- ===== OFFICE OF THE PRESIDENCY (President: 13 + Vice President: 4) =====
        ('Change all office door locks and keys so former members cannot enter', 'Office of the Presidency', 'High', 'Not Started', 'Working With: General Secretary. Urgent; replace door locks (not just padlocks).'),
        ('Finalize the 3-day-a-week (1:00 PM - 5:00 PM) office shift roster around class schedules', 'Office of the Presidency', 'High', 'Not Started', 'Working With: General Secretary. Assign exact days and offices around class schedules.'),
        ('Lead team alignment meetings and oversee progress updates across all offices', 'Office of the Presidency', 'Medium', 'Not Started', 'Working With: General Secretary and All Executives. Bi-weekly physical stand-ups and weekly online reports.'),
        ('Retrieve and review the previous union anthem (audio and lyrics)', 'Office of the Presidency', 'Low', 'Not Started', 'Pending review.'),
        ('Lead the Nigerian Embassy visit (official letter, fee reductions, emergency arrest line, monthly support & event space)', 'Office of the Presidency', 'High', 'Not Started', 'Working With: General Secretary and Visitation Team. Priority #1; prepare written report of student problems before visit.'),
        ('Visit Al-Azhar (Dar Al-Khasa & Ma''ahad Bu''uth) and immigration authorities on residency (iqama) issues', 'Office of the Presidency', 'High', 'Not Started', 'Working With: General Secretary, Education Secretary, Financial Secretary. Propose free online appointment system.'),
        ('Connect with the Nigerian Community and regional unions', 'Office of the Presidency', 'Medium', 'Not Started', 'Working With: General Secretary. Decide per union whether to visit or invite to NSUE office.'),
        ('Coordinate with the NSUE Alexandria branch', 'Office of the Presidency', 'Medium', 'Not Started', 'Working With: General Secretary and Vice President. Ongoing coordination and official recognition.'),
        ('Meet student unions of other countries to explore collaborations and co-sponsorships', 'Office of the Presidency', 'Medium', 'Not Started', 'Working With: International Secretary. Libyan/Sudanese, Senegal, ASEAN, Thailand, Indonesia, and West African unions.'),
        ('Welcome visiting Nigerian scholars and invite them for talks and podcast episodes', 'Office of the Presidency', 'Medium', 'Not Started', 'Working With: General Secretary and Education Secretary. Ongoing whenever scholars visit.'),
        ('Launch the NSUE Podcast (using borrowed gear in exchange for office space)', 'Office of the Presidency', 'Medium', 'Not Started', 'Working With: General Secretary and PRO. Borrow mics, lights, and camera gear; seek sponsors later.'),
        ('Lead planning for the 2-day Pan-African Flagship Conference (AI for Education in Africa) and send official invitations', 'Office of the Presidency', 'High', 'Not Started', 'Working With: General Secretary, International Secretary, Financial Secretary. Exact dates pending (mid-July vs first week of resumption).'),
        ('Guide final decision on the Student Arrest Protocol', 'Office of the Presidency', 'High', 'Deferred', 'Working With: All Executives. Deferred pending final decision on regional unions vs NSUE intervention.'),
        ('Oversee the office suggestion box and follow up on submitted student notes', 'Office of the Presidency', 'Medium', 'Not Started', 'Role: Vice President. Working With: PRO. Check weekly alongside online feedback form.'),
        ('Print the portable standing banner for official visits and school trips', 'Office of the Presidency', 'Medium', 'Not Started', 'Role: Vice President. Working With: Financial Secretary. Approved.'),
        ('Follow up on any embassy-stamped promises from the past administration', 'Office of the Presidency', 'Medium', 'Not Started', 'Role: Vice President. Working With: Financial Secretary.'),
        ('Coordinate with the NSUE Alexandria branch (VP follow-up)', 'Office of the Presidency', 'Medium', 'Not Started', 'Role: Vice President. Working With: President and General Secretary.'),

        -- ===== OFFICE OF THE GENERAL SECRETARY (12) =====
        ('Change all office door locks and keys', 'General Secretariat', 'High', 'Not Started', 'Working With: President. Urgent; replace door locks (not just padlocks).'),
        ('Finalize the 3-day-a-week office shift roster', 'General Secretariat', 'High', 'Not Started', 'Working With: President. 1:00 PM - 5:00 PM around class schedules.'),
        ('Support the official union hotline and office phone setup', 'General Secretariat', 'High', 'Not Started', 'Working With: Treasurer. Keep small phone physically at office for whoever is on duty.'),
        ('Check and list any old union debts (only accept officially stamped & signed records from the past administration)', 'General Secretariat', 'Medium', 'Not Started', 'Working With: Financial Secretary and Education Secretary. Do not pay undocumented claims.'),
        ('Keep the constitution as it is for now (review deferred toward end of tenure)', 'General Secretariat', 'Low', 'Deferred', 'Constitutional review/amendments deferred until near the end of the one-year tenure.'),
        ('Lead appointment of active university and school representatives (after the school database is done)', 'General Secretariat', 'High', 'Not Started', 'Working With: Education Secretary and PRO 2.'),
        ('Publish step-by-step residency renewal guides', 'General Secretariat', 'Medium', 'Not Started', 'Working With: Education Secretary. Ministry approval, school papers, bank payment, and submission steps.'),
        ('Serve as camera/phone operator on the Media Team', 'General Secretariat', 'Medium', 'Not Started', 'Working With: PRO and Social Secretary.'),
        ('Compile a record of past partner organizations, unions, and businesses', 'General Secretariat', 'Medium', 'Not Started', 'Working With: International Secretary and Assistant.'),
        ('Oversee mid-year financial/goal check and end-of-year audit and handover', 'General Secretariat', 'Medium', 'Not Started', 'Working With: Financial Secretary and Treasurer. One-year tenure confirmed.'),
        ('Track the female-only WhatsApp group alongside the main union group', 'General Secretariat', 'Medium', 'Not Started', 'Working With: Women''s Affairs Secretary.'),
        ('Receive alternative office rental pricing plans', 'General Secretariat', 'Medium', 'Not Started', 'Working With: Financial Secretary, Social Secretary, Treasurer.'),

        -- ===== OFFICE OF THE FINANCIAL SECRETARY (Financial Secretary: 13 + Treasurer: 5) =====
        ('Chair the 4-person Student ID Card Committee (100 EGP price, batch printing, QR code, passport-linked ID number, 10% event discount, no soft copies)', 'Finance', 'High', 'Not Started', 'Working With: Treasurer, Education Secretary, Social Secretary. Production cost 10-15 EGP; print in batches.'),
        ('Put a First Aid and Emergency Safety Kit in the office (confirm cost and placement immediately)', 'Finance', 'High', 'Not Started', 'Working With: Welfare / First Aid Lead (with President). Start immediately.'),
        ('Replace the old office wall banner with a 3D wall design (seek voluntary sponsorship)', 'Finance', 'Medium', 'Not Started', 'Working With: PRO. Seek voluntary sponsorship to fund it.'),
        ('Print the portable standing banner for visits and trips', 'Finance', 'Medium', 'Not Started', 'Working With: Vice President. Approved.'),
        ('List old debts and enforce the stamped-proof-only rule (no undocumented claims paid)', 'Finance', 'High', 'Not Started', 'Working With: Education Secretary and Assistant General Secretary.'),
        ('Enforce strict spending and self-funding rules across all events', 'Finance', 'High', 'Not Started', 'Working With: Treasurer. No costly events/tournaments until full funding or sponsorship is secured.'),
        ('Manage union office and AV equipment rentals (no parties or overnight stays; refundable damage deposit)', 'Finance', 'Medium', 'Not Started', 'Working With: Social Secretary and Treasurer.'),
        ('Launch the Online Business Directory on the website (student businesses listed monthly)', 'Finance', 'Medium', 'Not Started', 'Working With: PRO and Technology Lead.'),
        ('Offer paid sponsor mentions on YouTube, podcast, and social media videos', 'Finance', 'Medium', 'Not Started', 'Working With: PRO.'),
        ('Organize Student Trade Fairs and paid vendor stalls', 'Finance', 'Medium', 'Not Started', 'Working With: Women''s Affairs Secretary.'),
        ('Support planning for the Cultural Day / Festival and Sallah Feast (free entry funded by vendor stalls)', 'Finance', 'Medium', 'Not Started', 'Working With: Social Secretary and All Executives.'),
        ('Support the 2-day Pan-African Flagship Conference', 'Finance', 'High', 'Not Started', 'Working With: President, General Secretary, International Secretary.'),
        ('Run mid-year check and end-of-year audit and handover', 'Finance', 'Medium', 'Not Started', 'Working With: General Secretary and Treasurer.'),
        ('Manage the official union SIM card and link the InstaPay account to it (plus keep a small phone at the office)', 'Finance', 'High', 'Not Started', 'Role: Treasurer. Working With: General Secretary. SIM card already obtained; link InstaPay for centralized payments.'),
        ('Serve on the 4-person Student ID Card Committee (Treasurer)', 'Finance', 'High', 'Not Started', 'Role: Treasurer. Working With: Financial Secretary, Education Secretary, Social Secretary.'),
        ('Enforce strict spending rules and track all payments centrally (no hand-to-hand cash)', 'Finance', 'High', 'Not Started', 'Role: Treasurer. Working With: Financial Secretary.'),
        ('Manage union office and AV equipment rental payments and refundable deposits', 'Finance', 'Medium', 'Not Started', 'Role: Treasurer. Working With: Financial Secretary and Social Secretary.'),
        ('Run mid-year financial check and end-of-year audit and handover (Treasurer)', 'Finance', 'Medium', 'Not Started', 'Role: Treasurer. Working With: General Secretary and Financial Secretary.'),

        -- ===== OFFICE OF THE EDUCATION SECRETARY (14) =====
        ('Build the complete database of Nigerian universities, secondary schools, and prior NSUE ties in Egypt', 'Education', 'High', 'Not Started', 'Working With: Secretary. Top priority — campus reps, sports, and school outreach depend on it.'),
        ('Appoint active campus representatives across all universities and schools once research is done', 'Education', 'High', 'Not Started', 'Working With: General Secretary and PRO 2.'),
        ('Serve on the 4-person Student ID Card Committee', 'Education', 'High', 'Not Started', 'Working With: Financial Secretary, Treasurer, Social Secretary.'),
        ('Organize New Student Orientation (when new students arrive) and Outgoing Graduation', 'Education', 'Medium', 'Not Started', 'Working With: Assistant Education Secretary.'),
        ('Publish verified university admission guides and anti-scam videos', 'Education', 'High', 'Not Started', 'Working With: PRO and Technology Lead. Protects incoming students from dishonest agents.'),
        ('Launch free hybrid Arabic and English classes (in talks with Markaz Sheikh Zayed)', 'Education', 'Medium', 'Not Started', 'Working With: Assistant Education Secretary and Women''s Affairs Secretary. Small token/certificate fee; attendance required.'),
        ('Publish the Monthly Academic Bulletin (text and video)', 'Education', 'Medium', 'Not Started', 'Working With: Media Team / PRO. Monthly schedule.'),
        ('Host study sessions, lectures, and motivational talks open to all students', 'Education', 'Medium', 'Not Started', 'Working With: Assistant Education Secretary.'),
        ('Host Quran (Ramadan), Mathematics, English, and Presentation competitions', 'Education', 'Medium', 'Not Started', 'Working With: Social Secretary and Assistant Education Secretary. Include youth and adult categories.'),
        ('Host free practical tech and skills workshops (coding, AI, crafts) and seek AI/tech student discounts', 'Education', 'Medium', 'Not Started', 'Working With: Women''s Affairs Secretary (Ali assisting with AI discount contact).'),
        ('Partner with Toastmasters clubs in Egypt for public speaking training', 'Education', 'Medium', 'Not Started', 'Working With: Women''s Affairs Secretary. Include women-only sessions.'),
        ('Publish residency renewal guides', 'Education', 'Medium', 'Not Started', 'Working With: General Secretary.'),
        ('Connect students to Egyptian training programs (like ITI) and internships', 'Education', 'Medium', 'Not Started', 'Working With: International Secretary.'),
        ('Support website Freelance Hub section', 'Education', 'Medium', 'Not Started', 'Working With: Technology Lead.'),

        -- ===== OFFICE OF THE PUBLIC RELATIONS OFFICER (PRO) (12) =====
        ('Lead and recruit volunteers for the Media and Content Production Team', 'Public Relations', 'High', 'Not Started', 'Working With: General Secretary and Social Secretary. Camera, editing, graphics, voice-over, content creators.'),
        ('Create fresh official social media accounts on TikTok, YouTube, LinkedIn, X, Facebook, and Instagram', 'Public Relations', 'High', 'Not Started', 'Working With: Social Secretary. Do not tie to personal credentials.'),
        ('Manage the official WhatsApp Channel and announcement rules in the main group', 'Public Relations', 'Medium', 'Not Started', 'Channel created; ongoing moderation.'),
        ('Cover every union activity, visit, and event with photos and videos (tag featured executives)', 'Public Relations', 'Medium', 'Not Started', 'Working With: Media Team. Immediate and ongoing.'),
        ('Oversee the office suggestion box and online feedback form', 'Public Relations', 'Medium', 'Not Started', 'Working With: Vice President and Technology Lead. Meet carpenter for box.'),
        ('Check all office equipment (projector, printers; borrow mics and speakers until purchased)', 'Public Relations', 'Medium', 'Not Started', 'Working With: Assigned executive. Projector and printers available; mics/speakers needed.'),
        ('Replace the old office wall banner with a 3D wall design', 'Public Relations', 'Medium', 'Not Started', 'Working With: Financial Secretary. Seeking voluntary sponsorship.'),
        ('Publish the Monthly Academic Bulletin and anti-scam admission videos', 'Public Relations', 'Medium', 'Not Started', 'Working With: Education Secretary.'),
        ('Launch the NSUE Podcast', 'Public Relations', 'Medium', 'Not Started', 'Working With: President and General Secretary.'),
        ('Launch Online Business Directory and paid sponsor mentions', 'Public Relations', 'Medium', 'Not Started', 'Working With: Financial Secretary and Technology Lead.'),
        ('Film promo videos of the union office for rental marketing', 'Public Relations', 'Medium', 'Not Started', 'Working With: Media Team.'),
        ('Support appointment of university and school representatives (PRO 2)', 'Public Relations', 'Medium', 'Not Started', 'Working With: Education Secretary and General Secretary.'),

        -- ===== OFFICE OF THE SOCIAL SECRETARY (7) =====
        ('Arrange one professional group photo of the executives for the office wall', 'Social', 'Medium', 'Not Started', 'Working With: Media Team and All Executives. Hire photographer and schedule shoot.'),
        ('Serve on the 4-person Student ID Card Committee and coordinate optional merch (T-shirt, cap, pin)', 'Social', 'High', 'Not Started', 'Working With: Financial Secretary, Treasurer, Education Secretary. Mock-ups to be designed.'),
        ('Organize affordable student trips (Alexandria, Mount Sinai with flashlights/merch, Red Sea)', 'Social', 'Medium', 'Not Started', 'Working With: International Secretary.'),
        ('Support Cultural Day / Festival and Sallah Feast (free gate entry funded by vendor stalls)', 'Social', 'Medium', 'Not Started', 'Working With: Financial Secretary and All Executives.'),
        ('Support Quran, Mathematics, English, and Presentation competitions', 'Social', 'Medium', 'Not Started', 'Working With: Education Secretary.'),
        ('Support fresh social media accounts and media team', 'Social', 'Medium', 'Not Started', 'Working With: PRO and General Secretary.'),
        ('Support office and AV equipment rental management', 'Social', 'Medium', 'Not Started', 'Working With: Financial Secretary and Treasurer.'),

        -- ===== OFFICE OF THE INTERNATIONAL AFFAIRS SECRETARY (6) =====
        ('Compile a record of all past partner organizations, unions, and businesses', 'International Affairs', 'Medium', 'Not Started', 'Working With: General Secretary and Assistant. Reach out and schedule meetings with President.'),
        ('Organize meetings with other countries'' student unions (Libyan/Sudanese, Senegal, ASEAN, Thailand, Indonesia, West African unions)', 'International Affairs', 'Medium', 'Not Started', 'Working With: President. Invite to NSUE office for collaborations.'),
        ('Connect students to Egyptian training programs (like ITI) and internships', 'International Affairs', 'Medium', 'Not Started', 'Working With: Education Secretary.'),
        ('Co-lead planning and invitations for the 2-day Pan-African Flagship Conference', 'International Affairs', 'High', 'Not Started', 'Working With: President, General Secretary, Financial Secretary.'),
        ('Present clear plans, partner lists, and zero-debt budgets before launching international projects', 'International Affairs', 'High', 'Not Started', 'Ongoing policy.'),
        ('Collaborate on affordable student trips with other unions', 'International Affairs', 'Medium', 'Not Started', 'Working With: Social Secretary.'),

        -- ===== OFFICE OF THE SPORTS SECRETARY (6) =====
        ('Meet the former Sports Secretary to collect jerseys, footballs, and sports equipment', 'Sports', 'High', 'Not Started', 'Working With: Assistant Sports Secretary. Handover meeting already scheduled.'),
        ('Survey male and female student numbers per university and set up campus sports scouts', 'Sports', 'High', 'Not Started', 'Working With: Campus Representatives.'),
        ('Organize friendly match (Danfodio vs. Yostaneg), open tryouts, state tournaments, and inter-union matches (after exams)', 'Sports', 'Medium', 'Not Started', 'Working With: Sports Committee and Media Team. Secure sponsors before buying gear.'),
        ('Assign in-house commentators in English, Hausa, and Yoruba', 'Sports', 'Low', 'Not Started', 'Working With: PRO / Media Team.'),
        ('Set up decentralized campus sports (volleyball, table tennis) plus monthly/bi-monthly central gatherings', 'Sports', 'Medium', 'Not Started', 'Working With: Campus Representatives.'),
        ('Run women''s sports strictly privately (survey female students first; enclosed venues only; no public photos/videos)', 'Sports', 'High', 'Not Started', 'Working With: Women''s Affairs Secretary. Strict privacy rule applies.'),

        -- ===== OFFICE OF THE WOMEN AFFAIRS SECRETARY (12) =====
        ('Contact past Women''s Affairs leaders, mobilize female hostels, and appoint female campus reps', 'Women Affairs', 'High', 'Not Started', 'Working With: Education Secretary. Initial target 10-20% turnout.'),
        ('Maintain the female-only WhatsApp group alongside the main union group', 'Women Affairs', 'Medium', 'Not Started', 'Working With: General Secretary.'),
        ('Host the 50-person New Year Vision Board Picnic at Al-Azhar Park (female-only; early January)', 'Women Affairs', 'High', 'Not Started', 'Self-funded entry, bring your own food; female-only.'),
        ('Create and share the Female Safety Booklet (print and PDF; explore NCHR / NCW contact)', 'Women Affairs', 'Medium', 'Not Started', 'Based on picnic/group feedback.'),
        ('Run quarterly workshops: Q1 LinkedIn & networking, Q2 sales/marketing & professional skills, Q3 public speaking', 'Women Affairs', 'Medium', 'Not Started', 'Working With: Education Secretary.'),
        ('Run women-only public speaking sessions alongside general Toastmasters sessions', 'Women Affairs', 'Medium', 'Not Started', 'Working With: Education Secretary.'),
        ('Support female participation in free hybrid Arabic and English classes', 'Women Affairs', 'Medium', 'Not Started', 'Working With: Education Secretary.'),
        ('Host the Mental Health Discussion Session with a volunteer professional/doctor', 'Women Affairs', 'Medium', 'Not Started', 'Volunteer professional/doctor.'),
        ('Host the Pre-Eid Beauty Day (henna, hair, nails; voiceovers/BTS only, no uncovered hair shown)', 'Women Affairs', 'Medium', 'Not Started', 'Working With: Media Team. Strict privacy rule applies.'),
        ('Host a mid-year fun beach trip for female students', 'Women Affairs', 'Low', 'Not Started', 'Mid-year schedule.'),
        ('Organize Student Trade Fairs and year-end job skills/career conference', 'Women Affairs', 'Medium', 'Not Started', 'Working With: Financial Secretary.'),
        ('Coordinate private women''s sports and monthly gatherings', 'Women Affairs', 'Medium', 'Not Started', 'Working With: Sports Secretary. Enclosed female-only venues only.')
    ) as t(title, office, priority, status, notes)
  loop
    v_idx := v_idx + 1;

    -- Idempotency: skip if a non-deleted record with same title and office already exists
    if exists (
      select 1
      from public.database_records dr
      join public.pages p on p.id = dr.page_id
      join public.property_values pv_dept on pv_dept.record_id = dr.id and pv_dept.property_id = v_dept_prop_id
      where dr.database_id = v_db_id
        and dr.deleted_at is null
        and lower(trim(p.title)) = lower(trim(v_task.title))
        and lower(trim(coalesce(pv_dept.value_text, ''))) = lower(trim(v_task.office))
    ) then
      continue;
    end if;

    v_page_id := gen_random_uuid();
    v_rec_id := gen_random_uuid();

    insert into public.pages (
      id, workspace_id, database_id, section, visibility, title, icon, created_by, last_edited_by
    ) values (
      v_page_id, v_ws_id, v_db_id, 'shared', 'workspace', v_task.title, 'file', v_creator_id, v_creator_id
    );

    insert into public.database_records (
      id, database_id, page_id, workspace_id, created_by, position, sensitivity_level
    ) values (
      v_rec_id, v_db_id, v_page_id, v_ws_id, v_creator_id, 'a' || lpad(v_idx::text, 4, '0'), 'standard'
    );

    if v_title_prop_id is not null then
      insert into public.property_values (record_id, property_id, workspace_id, value_text)
      values (v_rec_id, v_title_prop_id, v_ws_id, v_task.title)
      on conflict (record_id, property_id) do update set value_text = excluded.value_text;
    end if;

    if v_dept_prop_id is not null then
      insert into public.property_values (record_id, property_id, workspace_id, value_text)
      values (v_rec_id, v_dept_prop_id, v_ws_id, v_task.office)
      on conflict (record_id, property_id) do update set value_text = excluded.value_text;
    end if;

    if v_priority_prop_id is not null then
      insert into public.property_values (record_id, property_id, workspace_id, value_text)
      values (v_rec_id, v_priority_prop_id, v_ws_id, v_task.priority)
      on conflict (record_id, property_id) do update set value_text = excluded.value_text;
    end if;

    if v_status_prop_id is not null then
      insert into public.property_values (record_id, property_id, workspace_id, value_text)
      values (v_rec_id, v_status_prop_id, v_ws_id, v_task.status)
      on conflict (record_id, property_id) do update set value_text = excluded.value_text;
    end if;

    if v_approval_prop_id is not null then
      insert into public.property_values (record_id, property_id, workspace_id, value_text)
      values (v_rec_id, v_approval_prop_id, v_ws_id, 'Approved')
      on conflict (record_id, property_id) do update set value_text = excluded.value_text;
    end if;

    if v_notes_prop_id is not null then
      insert into public.property_values (record_id, property_id, workspace_id, value_text)
      values (v_rec_id, v_notes_prop_id, v_ws_id, v_task.notes)
      on conflict (record_id, property_id) do update set value_text = excluded.value_text;
    end if;
  end loop;
end $$;
