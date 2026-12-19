import { RESERVED_FORM_SLUGS } from "./constants";

export function slugifyFormTitle(input: string): string {
  const normalized = input
    .toLowerCase()
    .trim()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72);
  return normalized || "new-form";
}

export function validateFormSlug(rawSlug: string): {
  valid: boolean;
  slug: string;
  error?: string;
} {
  const slug = slugifyFormTitle(rawSlug);
  if (slug.length < 2) {
    return { valid: false, slug, error: "Link slug must be at least 2 characters." };
  }
  if (slug.length > 80) {
    return { valid: false, slug, error: "Link slug must be 80 characters or fewer." };
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return {
      valid: false,
      slug,
      error: "Use lowercase letters, numbers, and hyphens only.",
    };
  }
  if (RESERVED_FORM_SLUGS.has(slug)) {
    return {
      valid: false,
      slug,
      error: `"${slug}" is reserved for an NSUE system page. Choose another link.`,
    };
  }
  return { valid: true, slug };
}

export function getPublicFormUrl(slug: string, origin?: string): string {
  const base =
    origin ||
    (typeof window !== "undefined" ? window.location.origin : process.env.NEXT_PUBLIC_SITE_URL) ||
    "https://nsue.org";
  const normalizedBase = base.replace(/\/+$/, "");
  return `${normalizedBase}/${slug}`;
}

export function getFormsStudioUrl(path = ""): string {
  const cleanPath = path.startsWith("/") ? path : path ? `/${path}` : "";
  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    if (host === "forms.nsue.org" || host === "form.nsue.org") {
      return cleanPath || "/";
    }
  }
  return `/workspace/forms${cleanPath}`;
}
