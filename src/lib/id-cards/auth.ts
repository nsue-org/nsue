import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { IdCardPortalRole, IdCardWorkflowStage } from "@/lib/id-cards/types";

export interface IdCardCallerContext {
  userId: string;
  email: string;
  fullName: string;
  positionTitle: string;
  workspaceId: string;
  isGeneralSecretary: boolean;
  isAdmin: boolean;
  roles: IdCardPortalRole[];
  canActOnStage: (stage: IdCardWorkflowStage) => boolean;
}

const STAGE_TO_ROLE: Partial<Record<IdCardWorkflowStage, IdCardPortalRole>> = {
  intake_review: "intake",
  eligibility_review: "verifier",
  payment_review: "finance",
  print_queue: "printer",
  ready_for_delivery: "delivery",
};

export async function resolveIdCardWorkspaceId(
  supabase: SupabaseClient,
  explicitWorkspaceId?: string | null
): Promise<string | null> {
  if (explicitWorkspaceId && /^[0-9a-f-]{36}$/i.test(explicitWorkspaceId)) {
    return explicitWorkspaceId;
  }

  const { data: siteRow } = await supabase
    .from("public_site_settings")
    .select("workspace_id")
    .limit(1)
    .maybeSingle();

  if (siteRow?.workspace_id) {
    return String(siteRow.workspace_id);
  }

  const { data: wsRow } = await supabase
    .from("workspaces")
    .select("id")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  return wsRow?.id ? String(wsRow.id) : null;
}

export async function getIdCardCallerContext(
  explicitWorkspaceId?: string | null
): Promise<{
  supabase: SupabaseClient;
  caller: IdCardCallerContext | null;
  error?: string;
  status?: number;
}> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      supabase,
      caller: null,
      error: "Authentication required",
      status: 401,
    };
  }

  const workspaceId = await resolveIdCardWorkspaceId(supabase, explicitWorkspaceId);
  if (!workspaceId) {
    return {
      supabase,
      caller: null,
      error: "NSUE workspace not configured",
      status: 500,
    };
  }

  const [{ data: ea }, { data: roleRows }] = await Promise.all([
    supabase
      .from("executive_assignments")
      .select("role, position_title, full_name, email, is_active")
      .eq("workspace_id", workspaceId)
      .eq("user_id", user.id)
      .eq("is_active", true)
      .maybeSingle(),
    supabase
      .from("id_card_role_assignments")
      .select("portal_role, is_active")
      .eq("workspace_id", workspaceId)
      .eq("user_id", user.id)
      .eq("is_active", true),
  ]);

  const isGeneralSecretary =
    ea?.role === "general_secretary" || ea?.position_title === "General Secretary";

  const assignedRoles = (roleRows ?? [])
    .map((r) => String(r.portal_role) as IdCardPortalRole)
    .filter(Boolean);

  const isAdmin = isGeneralSecretary || assignedRoles.includes("admin");

  if (!isAdmin && assignedRoles.length === 0) {
    return {
      supabase,
      caller: null,
      error:
        "You do not have an active ID Card Portal role assigned. Please ask the General Secretary to assign you from /workspace.",
      status: 403,
    };
  }

  const rolesSet = new Set<IdCardPortalRole>(
    isAdmin ? ["admin", ...assignedRoles] : assignedRoles
  );

  return {
    supabase,
    caller: {
      userId: user.id,
      email: String(ea?.email ?? user.email ?? ""),
      fullName: String(ea?.full_name ?? user.email ?? "NSUE Executive"),
      positionTitle: String(ea?.position_title ?? (isGeneralSecretary ? "General Secretary" : "Executive")),
      workspaceId,
      isGeneralSecretary,
      isAdmin,
      roles: Array.from(rolesSet),
      canActOnStage: (stage: IdCardWorkflowStage) => {
        if (isAdmin) return true;
        const needed = STAGE_TO_ROLE[stage];
        return Boolean(needed && rolesSet.has(needed));
      },
    },
  };
}
