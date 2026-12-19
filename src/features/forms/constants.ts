import type {
  FormField,
  FormFieldType,
  FormSettings,
  FormTheme,
} from "./types";

export const RESERVED_FORM_SLUGS = new Set([
  "admin",
  "api",
  "assets",
  "auth",
  "blog",
  "compliant-for-west-african-conference",
  "contact",
  "directory",
  "donate",
  "event",
  "events",
  "favicon",
  "fonts",
  "form",
  "forms",
  "forms-app",
  "freelance",
  "give-in-kind",
  "help",
  "id-card",
  "login",
  "logout",
  "manifest",
  "news",
  "pricing",
  "product",
  "public",
  "robots",
  "sitemap",
  "sports-tryouts",
  "west-african-conference-concern",
  "west-african-conference-concerns",
  "workspace",
]);

export const DEFAULT_FORM_THEME: FormTheme = {
  accent: "#0b57d0",
  surface: "#ffffff",
};

export const DEFAULT_FORM_SETTINGS: FormSettings = {
  submitLabel: "Submit response",
  confirmationTitle: "Response recorded",
  confirmationMessage: "Thank you for submitting this form.",
  allowMultiple: true,
};

export const FORM_ACCENT_PRESETS = [
  { name: "Material Blue", value: "#0b57d0" },
  { name: "NSUE Forest", value: "#0f6220" },
  { name: "Deep Indigo", value: "#3f51b5" },
  { name: "Warm Terracotta", value: "#b3261e" },
  { name: "Teal Slate", value: "#00695c" },
  { name: "Charcoal", value: "#202124" },
];

export interface FieldCatalogItem {
  type: FormFieldType;
  label: string;
  description: string;
  group: "text" | "choice" | "structured" | "layout";
  defaultLabel: string;
  defaultPlaceholder?: string;
}

export const FIELD_CATALOG: FieldCatalogItem[] = [
  {
    type: "short_text",
    label: "Short text",
    description: "Name, student ID, university, or brief answer",
    group: "text",
    defaultLabel: "Full name",
    defaultPlaceholder: "Type your answer",
  },
  {
    type: "long_text",
    label: "Paragraph",
    description: "Multi-line explanation or feedback",
    group: "text",
    defaultLabel: "Additional details",
    defaultPlaceholder: "Write a detailed response",
  },
  {
    type: "email",
    label: "Email",
    description: "Validated email address",
    group: "text",
    defaultLabel: "Email address",
    defaultPlaceholder: "name@example.com",
  },
  {
    type: "phone",
    label: "Phone number",
    description: "Contact phone or WhatsApp number",
    group: "text",
    defaultLabel: "Phone / WhatsApp number",
    defaultPlaceholder: "+20 100 000 0000",
  },
  {
    type: "number",
    label: "Number",
    description: "Age, year, quantity, or numeric value",
    group: "text",
    defaultLabel: "Number",
    defaultPlaceholder: "0",
  },
  {
    type: "url",
    label: "Website link",
    description: "Portfolio, social, or document URL",
    group: "text",
    defaultLabel: "Link",
    defaultPlaceholder: "https://",
  },
  {
    type: "radio",
    label: "Multiple choice",
    description: "Choose one option from a list",
    group: "choice",
    defaultLabel: "Select one option",
  },
  {
    type: "checkbox",
    label: "Checkboxes",
    description: "Select one or more options",
    group: "choice",
    defaultLabel: "Select all that apply",
  },
  {
    type: "dropdown",
    label: "Dropdown",
    description: "Compact single-choice menu",
    group: "choice",
    defaultLabel: "Choose from list",
  },
  {
    type: "yes_no",
    label: "Yes / No",
    description: "Simple binary confirmation",
    group: "choice",
    defaultLabel: "Do you confirm?",
  },
  {
    type: "date",
    label: "Date",
    description: "Pick a calendar date",
    group: "structured",
    defaultLabel: "Preferred date",
  },
  {
    type: "rating",
    label: "Rating (1–5)",
    description: "Star rating scale",
    group: "structured",
    defaultLabel: "How would you rate this?",
  },
  {
    type: "section",
    label: "Section header",
    description: "Group related questions visually",
    group: "layout",
    defaultLabel: "Section title",
  },
];

export function createFieldId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `fld_${crypto.randomUUID().replace(/-/g, "").slice(0, 10)}`;
  }
  return `fld_${Math.random().toString(36).slice(2, 12)}`;
}

export function createOptionId(): string {
  return `opt_${Math.random().toString(36).slice(2, 9)}`;
}

export function createDefaultField(type: FormFieldType): FormField {
  const item = FIELD_CATALOG.find((entry) => entry.type === type);
  const base: FormField = {
    id: createFieldId(),
    type,
    label: item?.defaultLabel ?? "Untitled question",
    description: "",
    placeholder: item?.defaultPlaceholder ?? "",
    required: type !== "section",
  };

  if (type === "radio" || type === "checkbox" || type === "dropdown") {
    base.options = [
      { id: createOptionId(), label: "Option 1" },
      { id: createOptionId(), label: "Option 2" },
    ];
  }

  if (type === "rating") {
    base.maxRating = 5;
  }

  return base;
}

export function createStarterFields(): FormField[] {
  return [
    {
      id: createFieldId(),
      type: "short_text",
      label: "Full name",
      description: "",
      placeholder: "Enter your full name",
      required: true,
    },
    {
      id: createFieldId(),
      type: "email",
      label: "Email address",
      description: "",
      placeholder: "you@example.com",
      required: true,
    },
  ];
}
