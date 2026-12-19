export type FormStatus = "draft" | "published" | "closed" | "archived";

export type FormPresentationMode = "classic" | "conversational";

export type FormFieldType =
  | "short_text"
  | "long_text"
  | "email"
  | "phone"
  | "number"
  | "url"
  | "dropdown"
  | "radio"
  | "checkbox"
  | "date"
  | "rating"
  | "yes_no"
  | "section";

export interface FormFieldOption {
  id: string;
  label: string;
}

export interface FormField {
  id: string;
  type: FormFieldType;
  label: string;
  description?: string;
  placeholder?: string;
  required: boolean;
  options?: FormFieldOption[];
  maxRating?: number;
}

export interface FormTheme {
  accent: string;
  surface: string;
}

export interface FormSettings {
  submitLabel: string;
  confirmationTitle: string;
  confirmationMessage: string;
  allowMultiple: boolean;
}

export interface NsueFormRecord {
  id: string;
  workspace_id: string | null;
  owner_user_id: string;
  owner_name: string;
  owner_office: string;
  owner_position: string;
  title: string;
  description: string;
  slug: string;
  status: FormStatus;
  presentation_mode: FormPresentationMode;
  theme: FormTheme;
  settings: FormSettings;
  fields: FormField[];
  submission_count: number;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export type FormAnswerValue = string | number | boolean | string[] | null;

export interface NsueFormSubmissionRecord {
  id: string;
  form_id: string;
  owner_user_id: string;
  answers: Record<string, FormAnswerValue>;
  respondent_name: string | null;
  respondent_email: string | null;
  metadata: Record<string, unknown>;
  submitted_at: string;
}

export interface FieldSummaryStat {
  fieldId: string;
  label: string;
  type: FormFieldType;
  answeredCount: number;
  totalSubmissions: number;
  breakdown?: Array<{ label: string; count: number; percent: number }>;
  average?: number;
  recentValues?: string[];
}

export interface CreateFormInput {
  title: string;
  description?: string;
  slug: string;
  presentation_mode?: FormPresentationMode;
  workspace_id?: string | null;
  owner_user_id: string;
  owner_name?: string;
  owner_office?: string;
  owner_position?: string;
  fields?: FormField[];
  theme?: FormTheme;
  settings?: FormSettings;
  status?: FormStatus;
}
