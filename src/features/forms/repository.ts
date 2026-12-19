import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { DEFAULT_FORM_SETTINGS, DEFAULT_FORM_THEME, createStarterFields } from "./constants";
import type {
  CreateFormInput,
  FormAnswerValue,
  FormField,
  FormPresentationMode,
  FormSettings,
  FormStatus,
  FormTheme,
  NsueFormRecord,
  NsueFormSubmissionRecord,
} from "./types";

function normalizeForm(row: Record<string, unknown>): NsueFormRecord {
  const rawTheme = (row.theme as Partial<FormTheme> | null) ?? {};
  const rawSettings = (row.settings as Partial<FormSettings> | null) ?? {};
  return {
    id: String(row.id),
    workspace_id: (row.workspace_id as string | null) ?? null,
    owner_user_id: String(row.owner_user_id),
    owner_name: String(row.owner_name ?? ""),
    owner_office: String(row.owner_office ?? ""),
    owner_position: String(row.owner_position ?? ""),
    title: String(row.title ?? "Untitled form"),
    description: String(row.description ?? ""),
    slug: String(row.slug ?? ""),
    status: (row.status as FormStatus) ?? "draft",
    presentation_mode: (row.presentation_mode as FormPresentationMode) ?? "classic",
    theme: {
      accent: rawTheme.accent ?? DEFAULT_FORM_THEME.accent,
      surface: rawTheme.surface ?? DEFAULT_FORM_THEME.surface,
    },
    settings: {
      submitLabel: rawSettings.submitLabel ?? DEFAULT_FORM_SETTINGS.submitLabel,
      confirmationTitle:
        rawSettings.confirmationTitle ?? DEFAULT_FORM_SETTINGS.confirmationTitle,
      confirmationMessage:
        rawSettings.confirmationMessage ?? DEFAULT_FORM_SETTINGS.confirmationMessage,
      allowMultiple: rawSettings.allowMultiple ?? DEFAULT_FORM_SETTINGS.allowMultiple,
    },
    fields: Array.isArray(row.fields) ? (row.fields as FormField[]) : [],
    submission_count: Number(row.submission_count ?? 0),
    published_at: (row.published_at as string | null) ?? null,
    created_at: String(row.created_at ?? ""),
    updated_at: String(row.updated_at ?? ""),
  };
}

export async function listExecutiveForms(
  scope: "mine" | "all" = "mine",
  currentUserId?: string
): Promise<NsueFormRecord[]> {
  const supabase = createSupabaseBrowserClient();
  let query = supabase
    .from("nsue_forms")
    .select("*")
    .order("updated_at", { ascending: false });

  if (scope === "mine" && currentUserId) {
    query = query.eq("owner_user_id", currentUserId);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => normalizeForm(row as Record<string, unknown>));
}

export async function getFormById(formId: string): Promise<NsueFormRecord | null> {
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase
    .from("nsue_forms")
    .select("*")
    .eq("id", formId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return data ? normalizeForm(data as Record<string, unknown>) : null;
}

export async function createNsueForm(input: CreateFormInput): Promise<NsueFormRecord> {
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase
    .from("nsue_forms")
    .insert({
      workspace_id: input.workspace_id ?? null,
      owner_user_id: input.owner_user_id,
      owner_name: input.owner_name ?? "",
      owner_office: input.owner_office ?? "",
      owner_position: input.owner_position ?? "",
      title: input.title.trim(),
      description: input.description ?? "",
      slug: input.slug.trim().toLowerCase(),
      status: input.status ?? "draft",
      presentation_mode: input.presentation_mode ?? "classic",
      theme: input.theme ?? DEFAULT_FORM_THEME,
      settings: input.settings ?? DEFAULT_FORM_SETTINGS,
      fields: input.fields ?? createStarterFields(),
    })
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return normalizeForm(data as Record<string, unknown>);
}

export async function updateNsueForm(
  formId: string,
  patch: Partial<{
    title: string;
    description: string;
    slug: string;
    status: FormStatus;
    presentation_mode: FormPresentationMode;
    theme: FormTheme;
    settings: FormSettings;
    fields: FormField[];
  }>
): Promise<NsueFormRecord> {
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase
    .from("nsue_forms")
    .update(patch)
    .eq("id", formId)
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return normalizeForm(data as Record<string, unknown>);
}

export async function deleteNsueForm(formId: string): Promise<void> {
  const supabase = createSupabaseBrowserClient();
  const { error } = await supabase.from("nsue_forms").delete().eq("id", formId);
  if (error) throw new Error(error.message);
}

export async function listFormSubmissions(
  formId: string
): Promise<NsueFormSubmissionRecord[]> {
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase
    .from("nsue_form_submissions")
    .select("*")
    .eq("form_id", formId)
    .order("submitted_at", { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []) as NsueFormSubmissionRecord[];
}

export async function deleteFormSubmission(submissionId: string): Promise<void> {
  const supabase = createSupabaseBrowserClient();
  const { error } = await supabase
    .from("nsue_form_submissions")
    .delete()
    .eq("id", submissionId);

  if (error) throw new Error(error.message);
}

export async function submitPublicForm(params: {
  slug: string;
  answers: Record<string, FormAnswerValue>;
  respondentName?: string | null;
  respondentEmail?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<{ submission_id: string; submitted_at: string }> {
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase.rpc("submit_nsue_form", {
    p_slug: params.slug,
    p_answers: params.answers,
    p_respondent_name: params.respondentName ?? null,
    p_respondent_email: params.respondentEmail ?? null,
    p_metadata: params.metadata ?? {},
  });

  if (error) throw new Error(error.message);
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) throw new Error("Submission failed. Please try again.");
  return row as { submission_id: string; submitted_at: string };
}
