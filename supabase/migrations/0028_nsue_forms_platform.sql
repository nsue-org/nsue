-- 0028_nsue_forms_platform.sql
-- Modular NSUE Forms Platform (Cloudflare + Supabase)
-- Tables: nsue_forms, nsue_form_submissions
-- Security: Strict RLS + SECURITY DEFINER public submission RPC + reserved-slug guard

CREATE TABLE IF NOT EXISTS public.nsue_forms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NULL,
  owner_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  owner_name TEXT NOT NULL DEFAULT '',
  owner_office TEXT NOT NULL DEFAULT '',
  owner_position TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 200),
  description TEXT NOT NULL DEFAULT '',
  slug TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'published', 'closed', 'archived')),
  presentation_mode TEXT NOT NULL DEFAULT 'classic'
    CHECK (presentation_mode IN ('classic', 'conversational')),
  theme JSONB NOT NULL DEFAULT '{"accent":"#0b57d0","surface":"#ffffff"}'::jsonb,
  settings JSONB NOT NULL DEFAULT '{"submitLabel":"Submit response","confirmationTitle":"Response recorded","confirmationMessage":"Thank you for submitting this form.","allowMultiple":true}'::jsonb,
  fields JSONB NOT NULL DEFAULT '[]'::jsonb,
  submission_count INT NOT NULL DEFAULT 0 CHECK (submission_count >= 0),
  published_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT nsue_forms_slug_format CHECK (
    slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'
    AND char_length(slug) BETWEEN 2 AND 80
  ),
  CONSTRAINT nsue_forms_reserved_slugs CHECK (
    slug NOT IN (
      'admin', 'api', 'assets', 'auth', 'blog', 'compliant-for-west-african-conference',
      'contact', 'directory', 'donate', 'event', 'events', 'favicon', 'fonts',
      'form', 'forms', 'forms-app', 'freelance', 'give-in-kind', 'help', 'id-card',
      'login', 'logout', 'manifest', 'news', 'pricing', 'product', 'public',
      'robots', 'sitemap', 'sports-tryouts', 'west-african-conference-concern',
      'west-african-conference-concerns', 'workspace'
    )
  )
);

CREATE INDEX IF NOT EXISTS idx_nsue_forms_owner
  ON public.nsue_forms (owner_user_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_nsue_forms_status_slug
  ON public.nsue_forms (status, slug);

CREATE TABLE IF NOT EXISTS public.nsue_form_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  form_id UUID NOT NULL REFERENCES public.nsue_forms(id) ON DELETE CASCADE,
  owner_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  respondent_name TEXT NULL,
  respondent_email TEXT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_nsue_form_submissions_form
  ON public.nsue_form_submissions (form_id, submitted_at DESC);

CREATE INDEX IF NOT EXISTS idx_nsue_form_submissions_owner
  ON public.nsue_form_submissions (owner_user_id, submitted_at DESC);

-- Maintain updated_at on nsue_forms
CREATE OR REPLACE FUNCTION public.nsue_forms_touch_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  IF NEW.status = 'published' AND (OLD.status IS DISTINCT FROM 'published') AND NEW.published_at IS NULL THEN
    NEW.published_at := now();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_nsue_forms_updated_at ON public.nsue_forms;
CREATE TRIGGER trg_nsue_forms_updated_at
  BEFORE UPDATE ON public.nsue_forms
  FOR EACH ROW
  EXECUTE FUNCTION public.nsue_forms_touch_updated_at();

-- Maintain submission_count atomically
CREATE OR REPLACE FUNCTION public.nsue_forms_sync_submission_count()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.nsue_forms
      SET submission_count = submission_count + 1
      WHERE id = NEW.form_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.nsue_forms
      SET submission_count = GREATEST(submission_count - 1, 0)
      WHERE id = OLD.form_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_nsue_form_submissions_count ON public.nsue_form_submissions;
CREATE TRIGGER trg_nsue_form_submissions_count
  AFTER INSERT OR DELETE ON public.nsue_form_submissions
  FOR EACH ROW
  EXECUTE FUNCTION public.nsue_forms_sync_submission_count();

-- Helper: check if current authenticated user has Presidency / General Secretary oversight
CREATE OR REPLACE FUNCTION public.is_nsue_forms_overseer()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.executive_assignments ea
    WHERE ea.user_id = auth.uid()
      AND ea.is_active = true
      AND (
        ea.role IN ('president', 'general_secretary')
        OR ea.position_title IN ('President', 'Vice President', 'General Secretary')
      )
  );
$$;

-- Enable RLS
ALTER TABLE public.nsue_forms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nsue_form_submissions ENABLE ROW LEVEL SECURITY;

-- Policies for nsue_forms
DROP POLICY IF EXISTS "Public can view published and closed forms" ON public.nsue_forms;
CREATE POLICY "Public can view published and closed forms"
  ON public.nsue_forms
  FOR SELECT
  TO anon, authenticated
  USING (status IN ('published', 'closed'));

DROP POLICY IF EXISTS "Owners and overseers can view forms" ON public.nsue_forms;
CREATE POLICY "Owners and overseers can view forms"
  ON public.nsue_forms
  FOR SELECT
  TO authenticated
  USING (owner_user_id = auth.uid() OR public.is_nsue_forms_overseer());

DROP POLICY IF EXISTS "Authenticated executives can create own forms" ON public.nsue_forms;
CREATE POLICY "Authenticated executives can create own forms"
  ON public.nsue_forms
  FOR INSERT
  TO authenticated
  WITH CHECK (owner_user_id = auth.uid());

DROP POLICY IF EXISTS "Owners can update own forms" ON public.nsue_forms;
CREATE POLICY "Owners can update own forms"
  ON public.nsue_forms
  FOR UPDATE
  TO authenticated
  USING (owner_user_id = auth.uid())
  WITH CHECK (owner_user_id = auth.uid());

DROP POLICY IF EXISTS "Owners can delete own forms" ON public.nsue_forms;
CREATE POLICY "Owners can delete own forms"
  ON public.nsue_forms
  FOR DELETE
  TO authenticated
  USING (owner_user_id = auth.uid());

-- Policies for nsue_form_submissions (NO public SELECT!)
DROP POLICY IF EXISTS "Owners and overseers can view submissions" ON public.nsue_form_submissions;
CREATE POLICY "Owners and overseers can view submissions"
  ON public.nsue_form_submissions
  FOR SELECT
  TO authenticated
  USING (owner_user_id = auth.uid() OR public.is_nsue_forms_overseer());

DROP POLICY IF EXISTS "Owners can delete submissions" ON public.nsue_form_submissions;
CREATE POLICY "Owners can delete submissions"
  ON public.nsue_form_submissions
  FOR DELETE
  TO authenticated
  USING (owner_user_id = auth.uid());

-- Safe public submission RPC (bypasses direct anonymous table insert to prevent spoofing)
CREATE OR REPLACE FUNCTION public.submit_nsue_form(
  p_slug TEXT,
  p_answers JSONB,
  p_respondent_name TEXT DEFAULT NULL,
  p_respondent_email TEXT DEFAULT NULL,
  p_metadata JSONB DEFAULT '{}'::jsonb
)
RETURNS TABLE (
  submission_id UUID,
  submitted_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_form public.nsue_forms%ROWTYPE;
  v_slug TEXT := lower(trim(COALESCE(p_slug, '')));
  v_id UUID;
  v_ts TIMESTAMPTZ;
BEGIN
  SELECT * INTO v_form
  FROM public.nsue_forms f
  WHERE f.slug = v_slug
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Form not found';
  END IF;

  IF v_form.status <> 'published' THEN
    RAISE EXCEPTION 'This form is not currently accepting responses';
  END IF;

  INSERT INTO public.nsue_form_submissions (
    form_id,
    owner_user_id,
    answers,
    respondent_name,
    respondent_email,
    metadata
  )
  VALUES (
    v_form.id,
    v_form.owner_user_id,
    COALESCE(p_answers, '{}'::jsonb),
    NULLIF(trim(COALESCE(p_respondent_name, '')), ''),
    NULLIF(trim(COALESCE(p_respondent_email, '')), ''),
    COALESCE(p_metadata, '{}'::jsonb)
  )
  RETURNING id, nsue_form_submissions.submitted_at INTO v_id, v_ts;

  RETURN QUERY SELECT v_id, v_ts;
END;
$$;

GRANT SELECT ON public.nsue_forms TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.nsue_forms TO authenticated;
GRANT SELECT, DELETE ON public.nsue_form_submissions TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_nsue_form(TEXT, JSONB, TEXT, TEXT, JSONB) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_nsue_forms_overseer() TO authenticated;
