import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { RESERVED_FORM_SLUGS } from "@/features/forms/constants";
import { PublicFormRenderer } from "@/features/forms/components/PublicFormRenderer";
import type { NsueFormRecord } from "@/features/forms/types";

export const dynamic = "force-dynamic";

async function loadPublicForm(slug: string): Promise<NsueFormRecord | null> {
  const normalized = slug.toLowerCase().trim();
  if (!normalized || RESERVED_FORM_SLUGS.has(normalized)) {
    return null;
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("nsue_forms")
      .select(
        "id, workspace_id, owner_user_id, owner_name, owner_office, owner_position, title, description, slug, status, presentation_mode, theme, settings, fields, submission_count, published_at, created_at, updated_at"
      )
      .eq("slug", normalized)
      .in("status", ["published", "closed"])
      .maybeSingle();

    if (error || !data) return null;
    return data as NsueFormRecord;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ formSlug: string }>;
}): Promise<Metadata> {
  const { formSlug } = await params;
  const form = await loadPublicForm(formSlug);
  if (!form) {
    return { title: "Form not found — NSUE" };
  }
  return {
    title: `${form.title} — NSUE Forms`,
    description:
      form.description ||
      "Official registration and submission form for the Nigerian Students Union in Egypt.",
  };
}

export default async function PublicShortLinkFormPage({
  params,
}: {
  params: Promise<{ formSlug: string }>;
}) {
  const { formSlug } = await params;
  const form = await loadPublicForm(formSlug);

  if (!form) {
    notFound();
  }

  return (
    <main className="min-h-[75vh] bg-[#f8f9fa] py-10 px-4 sm:px-6">
      <PublicFormRenderer form={form} />
    </main>
  );
}
