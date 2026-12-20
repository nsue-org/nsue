import React from "react";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { WorkspaceProvider } from "@/components/workspace/WorkspaceProvider";
import { WorkspaceQueryProvider } from "@/components/workspace/QueryProvider";

export const dynamic = "force-dynamic";

export default async function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  let userId: string | null = null;

  if (url && key) {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      redirect("/workspace/login");
    }
    userId = user.id;

    // Only run the claim RPC if this user does not yet have an active assignment row.
    // Avoids invoking a write/SECURITY DEFINER RPC on every protected route navigation.
    const { data: existingAssignment } = await supabase
      .from("executive_assignments")
      .select("id")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .limit(1)
      .maybeSingle();

    if (!existingAssignment) {
      await supabase.rpc("claim_executive_assignment");
    }
  }

  return (
    <WorkspaceQueryProvider initialUserId={userId}>
      <WorkspaceProvider>{children}</WorkspaceProvider>
    </WorkspaceQueryProvider>
  );
}
