import { NextRequest, NextResponse } from "next/server";
import { getIdCardCallerContext } from "@/lib/id-cards/auth";
import type { IdCardPortalRole } from "@/lib/id-cards/types";

export const dynamic = "force-dynamic";

const ALLOWED_ROLES = new Set<IdCardPortalRole>([
  "admin",
  "intake",
  "verifier",
  "finance",
  "printer",
  "delivery",
]);

export async function GET(req: NextRequest) {
  try {
    const workspaceId = req.nextUrl.searchParams.get("workspaceId")?.trim() || null;
    const { supabase, caller, error, status } = await getIdCardCallerContext(workspaceId);
    if (!caller) {
      return NextResponse.json({ error }, { status: status ?? 403 });
    }
    if (!caller.isAdmin) {
      return NextResponse.json(
        { error: "Only the General Secretary / Admin can manage ID card role appointments." },
        { status: 403 }
      );
    }

    const [{ data: executives }, { data: assignments }, { data: apps }] = await Promise.all([
      supabase
        .from("executive_assignments")
        .select("user_id, full_name, email, position_title, office_name, role, is_active")
        .eq("workspace_id", caller.workspaceId)
        .eq("is_active", true)
        .order("office_name", { ascending: true })
        .order("position_title", { ascending: true }),
      supabase
        .from("id_card_role_assignments")
        .select("id, user_id, portal_role, is_active, assigned_at")
        .eq("workspace_id", caller.workspaceId)
        .eq("is_active", true),
      supabase
        .from("id_card_applications")
        .select("workflow_stage")
        .eq("workspace_id", caller.workspaceId),
    ]);

    const counts: Record<string, number> = {};
    for (const a of apps ?? []) {
      const st = String(a.workflow_stage ?? "intake_review");
      counts[st] = (counts[st] ?? 0) + 1;
    }

    return NextResponse.json({
      ok: true,
      workspaceId: caller.workspaceId,
      executives: executives ?? [],
      assignments: assignments ?? [],
      counts,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load roles" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const workspaceId = String(body.workspaceId ?? "").trim() || null;
    const userId = String(body.userId ?? "").trim();
    const portalRole = String(body.portalRole ?? "").trim() as IdCardPortalRole;

    const { supabase, caller, error, status } = await getIdCardCallerContext(workspaceId);
    if (!caller) {
      return NextResponse.json({ error }, { status: status ?? 403 });
    }
    if (!caller.isAdmin) {
      return NextResponse.json(
        { error: "Only the General Secretary / Admin can assign roles." },
        { status: 403 }
      );
    }
    if (!userId || !ALLOWED_ROLES.has(portalRole)) {
      return NextResponse.json(
        { error: "Valid executive userId and portalRole are required." },
        { status: 400 }
      );
    }

    const { data, error: upsertErr } = await supabase
      .from("id_card_role_assignments")
      .upsert(
        {
          workspace_id: caller.workspaceId,
          user_id: userId,
          portal_role: portalRole,
          is_active: true,
          assigned_by: caller.userId,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "workspace_id,user_id,portal_role" }
      )
      .select("id, user_id, portal_role, is_active, assigned_at")
      .single();

    if (upsertErr) {
      return NextResponse.json({ error: upsertErr.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true, assignment: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not assign role" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const assignmentId = req.nextUrl.searchParams.get("id")?.trim() ?? "";
    const workspaceId = req.nextUrl.searchParams.get("workspaceId")?.trim() || null;

    const { supabase, caller, error, status } = await getIdCardCallerContext(workspaceId);
    if (!caller) {
      return NextResponse.json({ error }, { status: status ?? 403 });
    }
    if (!caller.isAdmin) {
      return NextResponse.json(
        { error: "Only the General Secretary / Admin can remove roles." },
        { status: 403 }
      );
    }
    if (!assignmentId) {
      return NextResponse.json({ error: "Assignment id is required." }, { status: 400 });
    }

    const { error: delErr } = await supabase
      .from("id_card_role_assignments")
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq("id", assignmentId)
      .eq("workspace_id", caller.workspaceId);

    if (delErr) {
      return NextResponse.json({ error: delErr.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not remove role" },
      { status: 500 }
    );
  }
}
