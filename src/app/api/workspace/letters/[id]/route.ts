import { NextRequest, NextResponse } from "next/server";
import {
  appendLetterAuditLog,
  getCallerExecutiveContext,
  getDefaultSignatoryNames,
} from "@/lib/workspace/letters-server";
import {
  mapLetterAuditLogRow,
  mapOfficialLetterRow,
} from "@/lib/workspace/letters-types";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const workspaceId = req.nextUrl.searchParams.get("workspaceId")?.trim() ?? "";

    const { createSupabaseServerClient } = await import("@/lib/supabase/server");
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const { data: row, error: fetchErr } = await supabase
      .from("official_letters")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (fetchErr || !row) {
      return NextResponse.json({ error: "Letter not found" }, { status: 404 });
    }

    const wsId = workspaceId || String(row.workspace_id);
    const ctx = await getCallerExecutiveContext(wsId);
    const isApprover = Boolean(
      ctx.caller && (ctx.caller.isPresident || ctx.caller.isGeneralSecretary)
    );
    const isVpOwner = Boolean(
      ctx.caller &&
        ctx.caller.isVicePresident &&
        row.created_by === ctx.caller.userId
    );
    if (!ctx.caller || (!isApprover && !isVpOwner)) {
      return NextResponse.json(
        {
          error:
            ctx.error ??
            "Forbidden: Official Correspondence is restricted to the President, General Secretary, and the Vice President (own letters).",
        },
        { status: ctx.status ?? 403 }
      );
    }

    const { data: logs } = await supabase
      .from("letter_audit_logs")
      .select("*")
      .eq("letter_id", id)
      .order("created_at", { ascending: false });

    const letter = mapOfficialLetterRow(row as Record<string, unknown>);
    if (!letter.isLocked && letter.status !== "approved") {
      const defaults = await getDefaultSignatoryNames(supabase, wsId);
      letter.presidentName = defaults.presidentName;
      letter.generalSecretaryName = defaults.generalSecretaryName;
    }

    const isCreatorOrApprover =
      !row.created_by || row.created_by === ctx.caller.userId;

    return NextResponse.json({
      letter,
      auditLogs: (logs ?? []).map((l) =>
        mapLetterAuditLogRow(l as Record<string, unknown>)
      ),
      permissions: {
        canEdit:
          (isApprover || isVpOwner) &&
          isCreatorOrApprover &&
          !row.is_locked &&
          row.status !== "approved" &&
          row.status !== "pending_approval",
        canSubmit:
          (isApprover || isVpOwner) &&
          isCreatorOrApprover &&
          !row.is_locked &&
          (row.status === "draft" || row.status === "rejected"),
        canApplyStamp:
          isApprover && !row.is_locked && row.status !== "approved",
        canApproveAsPresident:
          ctx.caller.isPresident &&
          !row.is_locked &&
          row.status === "pending_approval" &&
          !row.president_approved_at,
        canApproveAsGeneralSecretary:
          ctx.caller.isGeneralSecretary &&
          !row.is_locked &&
          row.status === "pending_approval" &&
          !row.gs_approved_at,
        canReject:
          isApprover &&
          !row.is_locked &&
          row.status === "pending_approval",
        canRevise: isApprover && row.status === "approved",
        canDelete:
          (isApprover || isVpOwner) &&
          isCreatorOrApprover &&
          !row.is_locked &&
          row.status === "draft",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load letter" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();

    const { createSupabaseServerClient } = await import("@/lib/supabase/server");
    const supabase = await createSupabaseServerClient();
    const { data: existing, error: fetchErr } = await supabase
      .from("official_letters")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (fetchErr || !existing) {
      return NextResponse.json({ error: "Letter not found" }, { status: 404 });
    }

    if (existing.is_locked || existing.status === "approved") {
      return NextResponse.json(
        {
          error:
            "Approved official letters are permanently read-only and cannot be edited.",
        },
        { status: 403 }
      );
    }

    const ctx = await getCallerExecutiveContext(String(existing.workspace_id));
    const isApprover = Boolean(
      ctx.caller && (ctx.caller.isGeneralSecretary || ctx.caller.isPresident)
    );
    const isVpOwner = Boolean(
      ctx.caller &&
        ctx.caller.isVicePresident &&
        existing.created_by === ctx.caller.userId
    );
    if (!ctx.caller || (!isApprover && !isVpOwner)) {
      return NextResponse.json(
        {
          error:
            "Only the President, General Secretary, or the authoring Vice President can edit this letter.",
        },
        { status: 403 }
      );
    }

    const isStampOnlyUpdate =
      body.includeStamp !== undefined &&
      body.letterDate === undefined &&
      body.recipientName === undefined &&
      body.subject === undefined &&
      body.bodyHtml === undefined;

    if (existing.status === "pending_approval") {
      if (!isApprover || !isStampOnlyUpdate) {
        return NextResponse.json(
          {
            error:
              "Letters awaiting approval cannot be edited without rejecting or returning to draft.",
          },
          { status: 409 }
        );
      }
    }

    const defaults = await getDefaultSignatoryNames(
      supabase,
      String(existing.workspace_id)
    );
    const patch: Record<string, unknown> = isStampOnlyUpdate
      ? { include_stamp: Boolean(body.includeStamp) }
      : {
          president_name: defaults.presidentName,
          general_secretary_name: defaults.generalSecretaryName,
        };
    if (!isStampOnlyUpdate) {
      if (body.letterDate !== undefined)
        patch.letter_date = String(body.letterDate).slice(0, 10);
      if (body.recipientName !== undefined)
        patch.recipient_name = String(body.recipientName);
      if (body.subject !== undefined) patch.subject = String(body.subject);
      if (body.bodyHtml !== undefined) patch.body_html = String(body.bodyHtml);
      if (body.includeStamp !== undefined && isApprover)
        patch.include_stamp = Boolean(body.includeStamp);
    }
    if (!isApprover) {
      // Vice President can never apply the official stamp or any signature
      patch.include_stamp = false;
    }

    const { data: updated, error: updateErr } = await supabase
      .from("official_letters")
      .update(patch)
      .eq("id", id)
      .select("*")
      .single();

    if (updateErr || !updated) {
      return NextResponse.json(
        { error: updateErr?.message ?? "Failed to update letter" },
        { status: 500 }
      );
    }

    await appendLetterAuditLog(supabase, {
      letterId: id,
      workspaceId: String(existing.workspace_id),
      caller: ctx.caller,
      action: "updated",
      details: { fields: Object.keys(patch) },
    });

    return NextResponse.json({
      letter: mapOfficialLetterRow(updated as Record<string, unknown>),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update letter" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { createSupabaseServerClient } = await import("@/lib/supabase/server");
    const supabase = await createSupabaseServerClient();

    const { data: existing } = await supabase
      .from("official_letters")
      .select("id, workspace_id, status, is_locked, created_by")
      .eq("id", id)
      .maybeSingle();

    if (!existing) {
      return NextResponse.json({ error: "Letter not found" }, { status: 404 });
    }
    if (existing.is_locked || existing.status !== "draft") {
      return NextResponse.json(
        { error: "Only unlocked draft letters can be deleted." },
        { status: 403 }
      );
    }

    const ctx = await getCallerExecutiveContext(String(existing.workspace_id));
    const isApprover = Boolean(
      ctx.caller && (ctx.caller.isGeneralSecretary || ctx.caller.isPresident)
    );
    const isVpOwner = Boolean(
      ctx.caller &&
        ctx.caller.isVicePresident &&
        existing.created_by === ctx.caller.userId
    );
    if (!ctx.caller || (!isApprover && !isVpOwner)) {
      return NextResponse.json(
        {
          error:
            "Only the President, General Secretary, or the authoring Vice President can delete draft letters.",
        },
        { status: 403 }
      );
    }

    const { error: delErr } = await supabase
      .from("official_letters")
      .delete()
      .eq("id", id);

    if (delErr) {
      return NextResponse.json({ error: delErr.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete letter" },
      { status: 500 }
    );
  }
}
