-- Add visibility / secrecy flags to database_records for Executive Activity Reports
ALTER TABLE public.database_records
  ADD COLUMN IF NOT EXISTS is_hidden BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS hidden_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS hidden_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_database_records_active_reports
  ON public.database_records (workspace_id, database_id, created_at DESC)
  WHERE deleted_at IS NULL;

-- Scalable server-side search & visibility-enforced listing for Executive Activity Reports
CREATE OR REPLACE FUNCTION public.get_executive_reports(
  p_workspace_id UUID,
  p_search TEXT DEFAULT '',
  p_limit INT DEFAULT 25,
  p_offset INT DEFAULT 0
)
RETURNS TABLE (
  id UUID,
  page_id UUID,
  created_by UUID,
  created_at TIMESTAMPTZ,
  submission_date TIMESTAMPTZ,
  title TEXT,
  is_hidden BOOLEAN,
  hidden_at TIMESTAMPTZ,
  author_name TEXT,
  author_position TEXT,
  author_office TEXT,
  fields JSONB,
  total_count BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_can_moderate BOOLEAN;
  v_db_id UUID;
  v_term TEXT := NULLIF(trim(COALESCE(p_search, '')), '');
  v_limit INT := LEAST(GREATEST(COALESCE(p_limit, 25), 1), 100);
  v_offset INT := GREATEST(COALESCE(p_offset, 0), 0);
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT
    (ea.role IN ('president', 'general_secretary')
     OR ea.position_title IN ('President', 'Vice President', 'General Secretary'))
  INTO v_can_moderate
  FROM public.executive_assignments ea
  WHERE ea.workspace_id = p_workspace_id
    AND ea.user_id = v_uid
    AND ea.is_active = true
  LIMIT 1;

  IF v_can_moderate IS NULL THEN
    RAISE EXCEPTION 'Forbidden: active executive assignment required';
  END IF;

  SELECT d.id INTO v_db_id
  FROM public.databases d
  WHERE d.workspace_id = p_workspace_id
    AND d.title = 'Executive Activity Reports'
    AND d.deleted_at IS NULL
  LIMIT 1;

  IF v_db_id IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  WITH base AS (
    SELECT
      dr.id,
      dr.page_id,
      dr.created_by,
      dr.created_at,
      dr.is_hidden,
      dr.hidden_at,
      COALESCE(NULLIF(trim(p.title), ''), 'Untitled Report') AS page_title,
      COALESCE(ea.full_name, ea.email, 'Executive Member') AS author_name,
      COALESCE(ea.position_title, '') AS author_position,
      COALESCE(ea.office_name, '') AS author_office,
      (
        SELECT pv_sub.value_date_start
        FROM public.property_values pv_sub
        JOIN public.database_properties dp_sub ON dp_sub.id = pv_sub.property_id
        WHERE pv_sub.record_id = dr.id
          AND dp_sub.name = 'Submission Date'
        LIMIT 1
      ) AS sub_date,
      COALESCE(
        (
          SELECT jsonb_object_agg(
            dp.name,
            COALESCE(
              to_jsonb(pv.value_text),
              to_jsonb(pv.value_date_start),
              to_jsonb(pv.value_number),
              to_jsonb(pv.value_boolean),
              pv.value_json
            )
          )
          FROM public.property_values pv
          JOIN public.database_properties dp ON dp.id = pv.property_id
          WHERE pv.record_id = dr.id
        ),
        '{}'::jsonb
      ) AS fields
    FROM public.database_records dr
    LEFT JOIN public.pages p ON p.id = dr.page_id
    LEFT JOIN public.executive_assignments ea
      ON ea.workspace_id = dr.workspace_id
      AND ea.user_id = dr.created_by
    WHERE dr.workspace_id = p_workspace_id
      AND dr.database_id = v_db_id
      AND dr.deleted_at IS NULL
      AND (dr.is_hidden = false OR v_can_moderate = true OR dr.created_by = v_uid)
      AND (
        v_term IS NULL
        OR COALESCE(p.title, '') ILIKE '%' || v_term || '%'
        OR COALESCE(ea.full_name, '') ILIKE '%' || v_term || '%'
        OR COALESCE(ea.position_title, '') ILIKE '%' || v_term || '%'
        OR COALESCE(ea.office_name, '') ILIKE '%' || v_term || '%'
        OR EXISTS (
          SELECT 1
          FROM public.property_values pv2
          WHERE pv2.record_id = dr.id
            AND pv2.value_text ILIKE '%' || v_term || '%'
        )
      )
  )
  SELECT
    b.id,
    b.page_id,
    b.created_by,
    b.created_at,
    COALESCE(b.sub_date, b.created_at) AS submission_date,
    COALESCE(NULLIF(trim(b.fields->>'Report Title'), ''), b.page_title) AS title,
    b.is_hidden,
    b.hidden_at,
    b.author_name,
    b.author_position,
    b.author_office,
    b.fields,
    COUNT(*) OVER() AS total_count
  FROM base b
  ORDER BY COALESCE(b.sub_date, b.created_at) DESC, b.created_at DESC
  LIMIT v_limit
  OFFSET v_offset;
END;
$$;

-- Toggle hidden/secret state (Presidency + General Secretary only)
CREATE OR REPLACE FUNCTION public.set_executive_report_hidden(
  p_workspace_id UUID,
  p_record_id UUID,
  p_is_hidden BOOLEAN
)
RETURNS TABLE (
  id UUID,
  is_hidden BOOLEAN,
  hidden_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_can_moderate BOOLEAN;
  v_db_id UUID;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT
    (ea.role IN ('president', 'general_secretary')
     OR ea.position_title IN ('President', 'Vice President', 'General Secretary'))
  INTO v_can_moderate
  FROM public.executive_assignments ea
  WHERE ea.workspace_id = p_workspace_id
    AND ea.user_id = v_uid
    AND ea.is_active = true
  LIMIT 1;

  IF COALESCE(v_can_moderate, false) = false THEN
    RAISE EXCEPTION 'Forbidden: only Presidency or General Secretary can hide or unhide reports';
  END IF;

  SELECT d.id INTO v_db_id
  FROM public.databases d
  WHERE d.workspace_id = p_workspace_id
    AND d.title = 'Executive Activity Reports'
    AND d.deleted_at IS NULL
  LIMIT 1;

  IF v_db_id IS NULL THEN
    RAISE EXCEPTION 'Executive Activity Reports database not found';
  END IF;

  RETURN QUERY
  UPDATE public.database_records dr
  SET
    is_hidden = p_is_hidden,
    hidden_by = CASE WHEN p_is_hidden THEN v_uid ELSE NULL END,
    hidden_at = CASE WHEN p_is_hidden THEN now() ELSE NULL END,
    updated_at = now()
  WHERE dr.id = p_record_id
    AND dr.workspace_id = p_workspace_id
    AND dr.database_id = v_db_id
    AND dr.deleted_at IS NULL
  RETURNING dr.id, dr.is_hidden, dr.hidden_at;
END;
$$;
