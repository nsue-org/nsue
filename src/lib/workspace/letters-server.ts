import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  sendNsueEmail,
  sendNsuePushToUsers,
} from "@/lib/notifications/send-alert";

export interface CallerExecutiveContext {
  userId: string;
  email: string;
  fullName: string;
  role: string;
  positionTitle: string;
  officeName: string;
  isGeneralSecretary: boolean;
  isPresident: boolean;
  isVicePresident: boolean;
  isLetterAuthor: boolean;
  isAuthorizedExecutive: boolean;
}

export async function getCallerExecutiveContext(
  workspaceId: string
): Promise<{
  supabase: SupabaseClient;
  caller: CallerExecutiveContext | null;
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

  const { data: ea, error } = await supabase
    .from("executive_assignments")
    .select("role, position_title, office_name, full_name, email, is_active")
    .eq("workspace_id", workspaceId)
    .eq("user_id", user.id)
    .eq("is_active", true)
    .maybeSingle();

  if (error || !ea) {
    return {
      supabase,
      caller: null,
      error: "Forbidden: active NSUE executive assignment required",
      status: 403,
    };
  }

  const role = String(ea.role ?? "executive");
  const positionTitle = String(ea.position_title ?? "");
  const isGeneralSecretary =
    role === "general_secretary" || positionTitle === "General Secretary";
  const isPresident = role === "president" || positionTitle === "President";
  const isVicePresident =
    role === "vice_president" || positionTitle === "Vice President";
  const isLetterAuthor = isGeneralSecretary || isPresident || isVicePresident;
  const isAuthorizedExecutive =
    role === "general_secretary" ||
    role === "president" ||
    role === "executive";

  return {
    supabase,
    caller: {
      userId: user.id,
      email: String(ea.email ?? user.email ?? ""),
      fullName: String(ea.full_name ?? user.email ?? "NSUE Executive"),
      role,
      positionTitle,
      officeName: String(ea.office_name ?? ""),
      isGeneralSecretary,
      isPresident,
      isVicePresident,
      isLetterAuthor,
      isAuthorizedExecutive,
    },
  };
}

export async function appendLetterAuditLog(
  supabase: SupabaseClient,
  params: {
    letterId: string;
    workspaceId: string;
    caller: CallerExecutiveContext;
    action: string;
    details?: Record<string, unknown>;
  }
): Promise<void> {
  await supabase.from("letter_audit_logs").insert({
    letter_id: params.letterId,
    workspace_id: params.workspaceId,
    actor_id: params.caller.userId,
    actor_name: params.caller.fullName,
    actor_role: params.caller.positionTitle || params.caller.role,
    action: params.action,
    details: params.details ?? {},
  });
}

export async function notifyLetterStakeholders(
  supabase: SupabaseClient,
  params: {
    workspaceId: string;
    origin: string;
    letterId: string;
    referenceNumber: string;
    subject: string;
    title: string;
    message: string;
    targetRoles: Array<"president" | "general_secretary">;
    extraUserIds?: string[];
  }
): Promise<void> {
  try {
    const { data: targets } = await supabase
      .from("executive_assignments")
      .select("user_id, email, role, position_title")
      .eq("workspace_id", params.workspaceId)
      .eq("is_active", true);

    const matched = (targets ?? []).filter((t) => {
      const isPres =
        t.role === "president" || t.position_title === "President";
      const isGs =
        t.role === "general_secretary" ||
        t.position_title === "General Secretary";
      if (params.targetRoles.includes("president") && isPres) return true;
      if (params.targetRoles.includes("general_secretary") && isGs) return true;
      if (params.extraUserIds?.includes(String(t.user_id))) return true;
      return false;
    });

    const emails = Array.from(
      new Set(matched.map((m) => String(m.email ?? "")).filter(Boolean))
    );
    const userIds = Array.from(
      new Set(
        matched
          .map((m) => (m.user_id ? String(m.user_id) : ""))
          .filter(Boolean)
      )
    );

    const url = `/workspace/letters/${params.letterId}`;
    await Promise.all([
      sendNsueEmail({
        to: emails,
        subject: `[NSUE Correspondence · ${params.referenceNumber}] ${params.title}`,
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #2c2c2b; max-width: 540px; line-height: 1.55;">
            <p style="font-size: 12px; color: #0f6220; font-weight: 600; margin-bottom: 4px;">NSUE OFFICIAL CORRESPONDENCE · ${params.referenceNumber}</p>
            <h3 style="margin: 0 0 8px 0;">${params.title}</h3>
            <p style="margin: 0 0 8px 0;"><strong>Subject:</strong> ${params.subject || "Official Letter"}</p>
            <p style="margin: 0 0 16px 0;">${params.message}</p>
            <a href="${params.origin}${url}" style="display: inline-block; padding: 10px 16px; background: #0f6220; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: 600;">Open Official Letter</a>
          </div>
        `,
      }),
      sendNsuePushToUsers(supabase, params.workspaceId, userIds, {
        title: `${params.referenceNumber} · ${params.title}`,
        body: params.message,
        url,
      }),
    ]);
  } catch {
    // Notifications must not break primary workflow mutations
  }
}

export async function getDefaultSignatoryNames(
  supabase: SupabaseClient,
  workspaceId: string
): Promise<{ presidentName: string; generalSecretaryName: string }> {
  const { data } = await supabase
    .from("executive_assignments")
    .select("full_name, role, position_title")
    .eq("workspace_id", workspaceId)
    .eq("is_active", true);

  let presidentName = "Com. Musami Umar Musami";
  let generalSecretaryName = "Com. Adam Ayinde Sulaiman";

  for (const row of data ?? []) {
    const pos = String(row.position_title ?? "");
    const role = String(row.role ?? "");
    const name = String(row.full_name ?? "").trim();
    if (!name) continue;
    const cleanName = name.replace(/^(comrade|com\.?)\s+/i, "").trim();
    const formatted = `Com. ${cleanName}`;
    if (pos === "President" || role === "president") {
      presidentName = formatted;
    } else if (pos === "General Secretary" || role === "general_secretary") {
      generalSecretaryName = formatted;
    }
  }

  return { presidentName, generalSecretaryName };
}
