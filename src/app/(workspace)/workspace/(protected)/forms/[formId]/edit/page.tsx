import React from "react";
import { FormBuilderStudio } from "@/features/forms/components/FormBuilderStudio";

export const dynamic = "force-dynamic";

export default async function WorkspaceFormEditPage({
  params,
}: {
  params: Promise<{ formId: string }>;
}) {
  const { formId } = await params;
  return <FormBuilderStudio formId={formId} />;
}
