import React from "react";
import { FormResponsesView } from "@/features/forms/components/FormResponsesView";

export const dynamic = "force-dynamic";

export default async function WorkspaceFormResponsesPage({
  params,
}: {
  params: Promise<{ formId: string }>;
}) {
  const { formId } = await params;
  return <FormResponsesView formId={formId} />;
}
