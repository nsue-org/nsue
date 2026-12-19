import React, { Suspense } from "react";
import { MyFormsDashboard } from "@/features/forms/components/MyFormsDashboard";

export const dynamic = "force-dynamic";

export default function WorkspaceFormsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f8f9fa] flex items-center justify-center text-sm text-[#5f6368]">
          Loading My Forms...
        </div>
      }
    >
      <MyFormsDashboard />
    </Suspense>
  );
}
