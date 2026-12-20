-- 0030: Performance indexes, RLS InitPlan optimization, and function hardening
-- Safe, additive, zero breaking changes to application logic or RLS semantics.

-- 1. High-impact covering indexes for hot foreign keys and filter columns
CREATE INDEX IF NOT EXISTS idx_pages_parent_id ON public.pages (parent_id);
CREATE INDEX IF NOT EXISTS idx_pages_teamspace_id ON public.pages (teamspace_id);
CREATE INDEX IF NOT EXISTS idx_pages_database_id ON public.pages (database_id);
CREATE INDEX IF NOT EXISTS idx_pages_created_by ON public.pages (created_by);
CREATE INDEX IF NOT EXISTS idx_pages_last_edited_by ON public.pages (last_edited_by);

CREATE INDEX IF NOT EXISTS idx_blocks_workspace_id ON public.blocks (workspace_id);
CREATE INDEX IF NOT EXISTS idx_blocks_parent_block_id ON public.blocks (parent_block_id);
CREATE INDEX IF NOT EXISTS idx_blocks_created_by ON public.blocks (created_by);

CREATE INDEX IF NOT EXISTS idx_databases_workspace_id ON public.databases (workspace_id);
CREATE INDEX IF NOT EXISTS idx_databases_host_page_id ON public.databases (host_page_id);
CREATE INDEX IF NOT EXISTS idx_database_properties_workspace_id ON public.database_properties (workspace_id);
CREATE INDEX IF NOT EXISTS idx_database_views_workspace_id ON public.database_views (workspace_id);
CREATE INDEX IF NOT EXISTS idx_database_records_created_by ON public.database_records (created_by);
CREATE INDEX IF NOT EXISTS idx_database_records_ws_db_active ON public.database_records (workspace_id, database_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_property_values_workspace_id ON public.property_values (workspace_id);
CREATE INDEX IF NOT EXISTS idx_database_relations_workspace_id ON public.database_relations (workspace_id);
CREATE INDEX IF NOT EXISTS idx_database_relations_source_prop ON public.database_relations (source_property_id);

CREATE INDEX IF NOT EXISTS idx_page_favorites_page_id ON public.page_favorites (page_id);
CREATE INDEX IF NOT EXISTS idx_page_visits_page_id ON public.page_visits (page_id);
CREATE INDEX IF NOT EXISTS idx_page_permissions_workspace_id ON public.page_permissions (workspace_id);
CREATE INDEX IF NOT EXISTS idx_teamspaces_workspace_id ON public.teamspaces (workspace_id);
CREATE INDEX IF NOT EXISTS idx_teamspace_members_user_id ON public.teamspace_members (user_id);

CREATE INDEX IF NOT EXISTS idx_executive_assignments_office_page_id ON public.executive_assignments (office_page_id);
CREATE INDEX IF NOT EXISTS idx_official_letters_created_by ON public.official_letters (created_by);
CREATE INDEX IF NOT EXISTS idx_official_letters_parent_letter_id ON public.official_letters (parent_letter_id);
CREATE INDEX IF NOT EXISTS idx_letter_audit_logs_workspace_id ON public.letter_audit_logs (workspace_id);
CREATE INDEX IF NOT EXISTS idx_letter_audit_logs_actor_id ON public.letter_audit_logs (actor_id);

CREATE INDEX IF NOT EXISTS idx_donation_pledges_workspace_id ON public.donation_pledges (workspace_id);
CREATE INDEX IF NOT EXISTS idx_inherited_debts_workspace_id ON public.inherited_debts (workspace_id);
CREATE INDEX IF NOT EXISTS idx_debt_installments_debt_id ON public.debt_installments (debt_id);
CREATE INDEX IF NOT EXISTS idx_debt_installments_workspace_id ON public.debt_installments (workspace_id);
CREATE INDEX IF NOT EXISTS idx_public_support_intake_workspace_id ON public.public_support_intake (workspace_id);
CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user_id ON public.push_subscriptions (user_id);
CREATE INDEX IF NOT EXISTS idx_push_subscriptions_workspace_id ON public.push_subscriptions (workspace_id);
CREATE INDEX IF NOT EXISTS idx_event_registrations_workspace_id ON public.event_registrations (workspace_id);
CREATE INDEX IF NOT EXISTS idx_event_registrations_post_id ON public.event_registrations (post_id);
CREATE INDEX IF NOT EXISTS idx_files_page_id ON public.files (page_id);
CREATE INDEX IF NOT EXISTS idx_files_record_id ON public.files (record_id);

-- 2. Fix auth_rls_initplan warnings: evaluate auth.uid() once per query via (select auth.uid())
ALTER POLICY "Authenticated users can create workspaces" ON public.workspaces
  WITH CHECK ((select auth.uid()) = created_by);

ALTER POLICY "Members can create pages in their workspaces" ON public.pages
  WITH CHECK (is_workspace_member(workspace_id) AND ((select auth.uid()) = created_by));

ALTER POLICY "Creators or workspace admins can delete pages" ON public.pages
  USING (is_workspace_member(workspace_id) AND ((created_by = (select auth.uid())) OR is_workspace_admin(workspace_id)));

ALTER POLICY "Users manage their own favorites" ON public.page_favorites
  USING (user_id = (select auth.uid()))
  WITH CHECK (user_id = (select auth.uid()));

ALTER POLICY "Users manage their own visits" ON public.page_visits
  USING (user_id = (select auth.uid()))
  WITH CHECK (user_id = (select auth.uid()));

ALTER POLICY "Workspace admins can manage teamspaces" ON public.teamspaces
  USING (EXISTS (
    SELECT 1 FROM public.workspace_members wm
    WHERE wm.workspace_id = teamspaces.workspace_id
      AND wm.user_id = (select auth.uid())
      AND wm.role = ANY (ARRAY['owner'::text, 'admin'::text])
  ));

ALTER POLICY "Users can view permissions for accessible pages" ON public.page_permissions
  USING (is_workspace_member(workspace_id) AND (((resource_type = 'page'::text) AND can_view_page(resource_id)) OR (subject_id = (select auth.uid()))));

ALTER POLICY "Owners, admins, or workspace creators can manage memberships" ON public.workspace_members
  USING (is_workspace_admin(workspace_id))
  WITH CHECK (
    is_workspace_admin(workspace_id)
    OR ((user_id = (select auth.uid())) AND (role = 'owner'::text) AND EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = workspace_members.workspace_id AND w.created_by = (select auth.uid())
    ))
  );

ALTER POLICY "Users who can edit page can insert blocks" ON public.blocks
  WITH CHECK (can_edit_page(page_id) AND ((select auth.uid()) = created_by));

ALTER POLICY "Authorized users can upload files" ON public.files
  WITH CHECK (is_workspace_member(workspace_id) AND ((select auth.uid()) = uploaded_by) AND ((page_id IS NULL) OR can_edit_page(page_id)));

ALTER POLICY "Authorized users can update/delete files" ON public.files
  USING (((select auth.uid()) = uploaded_by) OR ((page_id IS NOT NULL) AND can_edit_page(page_id)));

ALTER POLICY "Authorized users can view database records" ON public.database_records
  USING ((created_by = (select auth.uid())) OR can_view_record(id));

ALTER POLICY "Users can manage own push subscriptions" ON public.push_subscriptions
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

ALTER POLICY "Authenticated executives can create own forms" ON public.nsue_forms
  WITH CHECK (owner_user_id = (select auth.uid()));

ALTER POLICY "Owners and overseers can view forms" ON public.nsue_forms
  USING ((owner_user_id = (select auth.uid())) OR is_nsue_forms_overseer());

ALTER POLICY "Owners can update own forms" ON public.nsue_forms
  USING (owner_user_id = (select auth.uid()))
  WITH CHECK (owner_user_id = (select auth.uid()));

ALTER POLICY "Owners can delete own forms" ON public.nsue_forms
  USING (owner_user_id = (select auth.uid()));

ALTER POLICY "Owners and overseers can view submissions" ON public.nsue_form_submissions
  USING ((owner_user_id = (select auth.uid())) OR is_nsue_forms_overseer());

ALTER POLICY "Owners can delete submissions" ON public.nsue_form_submissions
  USING (owner_user_id = (select auth.uid()));

-- 3. Harden mutable search_path warnings on helper functions
ALTER FUNCTION public.prevent_locked_letter_mutation() SET search_path = public;
ALTER FUNCTION public.nsue_forms_touch_updated_at() SET search_path = public;
ALTER FUNCTION public.office_label_matches_executive(text, text, text) SET search_path = public;

-- 4. Defense-in-depth: revoke anonymous execute on internal executive RPCs
REVOKE EXECUTE ON FUNCTION public.get_executive_reports(uuid, text, integer, integer) FROM anon;
REVOKE EXECUTE ON FUNCTION public.set_executive_report_hidden(uuid, uuid, boolean) FROM anon;
