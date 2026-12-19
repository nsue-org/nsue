import type { FormAnswerValue, FormField } from "./types";

export function validateFormAnswers(
  fields: FormField[],
  answers: Record<string, FormAnswerValue>
): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};

  for (const field of fields) {
    if (field.type === "section") continue;
    const raw = answers[field.id];
    const isEmpty =
      raw === undefined ||
      raw === null ||
      (typeof raw === "string" && raw.trim() === "") ||
      (Array.isArray(raw) && raw.length === 0);

    if (field.required && isEmpty) {
      errors[field.id] = "This question is required.";
      continue;
    }

    if (isEmpty) continue;

    if (field.type === "email" && typeof raw === "string") {
      const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw.trim());
      if (!ok) {
        errors[field.id] = "Enter a valid email address.";
      }
    }

    if (field.type === "url" && typeof raw === "string") {
      try {
        const parsed = new URL(raw.trim());
        if (!["http:", "https:"].includes(parsed.protocol)) {
          errors[field.id] = "Link must start with http:// or https://.";
        }
      } catch {
        errors[field.id] = "Enter a valid URL starting with https://.";
      }
    }

    if (field.type === "number") {
      const num = typeof raw === "number" ? raw : Number(raw);
      if (Number.isNaN(num)) {
        errors[field.id] = "Enter a valid number.";
      }
    }
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function extractRespondentIdentity(
  fields: FormField[],
  answers: Record<string, FormAnswerValue>
): { name: string | null; email: string | null } {
  let name: string | null = null;
  let email: string | null = null;

  for (const field of fields) {
    const val = answers[field.id];
    if (typeof val !== "string" || !val.trim()) continue;
    const lowerLabel = field.label.toLowerCase();

    if (!email && (field.type === "email" || lowerLabel.includes("email"))) {
      email = val.trim();
    }
    if (!name && field.type === "short_text" && lowerLabel.includes("name")) {
      name = val.trim();
    }
  }

  return { name, email };
}
