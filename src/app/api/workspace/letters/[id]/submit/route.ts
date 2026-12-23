import { NextRequest, NextResponse } from "next/server";
import {
  appendLetterAuditLog,
  getCallerExecutiveContext,
  notifyLetterStakeholders,
} from "@/lib/workspace/letters-server";
import { mapOfficialLetterRow } from "@/lib/workspace/letters-types";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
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
        { error: "Approved letters are locked and cannot be re-submitted." },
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
            "Only the President, General Secretary, or the authoring Vice President can submit letters for approval.",
        },
        { status: 403 }
      );
    }

    if (existing.status === "pending_approval") {
      return NextResponse.json(
        { error: "This letter is already pending approval." },
        { status: 409 }
      );
    }

    if (!String(existing.subject ?? "").trim() || !String(existing.body_html ?? "").trim()) {
      return NextResponse.json(
        { error: "Please enter a Subject and Letter Body before submitting." },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const submittedByPresident = ctx.caller.isPresident;
    const submittedByGs = ctx.caller.isGeneralSecretary;
    const submitPatch: Record<string, unknown> = {
      status: "pending_approval",
      submitted_at: now,
      president_approved_by: submittedByPresident ? ctx.caller.userId : null,
      president_approved_name: submittedByPresident
        ? ctx.caller.fullName
        : null,
      president_approved_at: submittedByPresident ? now : null,
      gs_approved_by: submittedByGs ? ctx.caller.userId : null,
      gs_approved_name: submittedByGs ? ctx.caller.fullName : null,
      gs_approved_at: submittedByGs ? now : null,
      rejected_by: null,
      rejected_by_name: null,
      rejected_at: null,
      rejection_reason: null,
    };
    if (!isApprover) {
      // Vice President letters always enter pending review without stamp or signatures
      submitPatch.include_stamp = false;
    }

    const { data: updated, error: updateErr } = await supabase
      .from("official_letters")
      .update(submitPatch)
      .eq("id", id)
      .select("*")
      .single();

    if (updateErr || !updated) {
      return NextResponse.json(
        { error: updateErr?.message ?? "Failed to submit letter" },
        { status: 500 }
      );
    }

    await appendLetterAuditLog(supabase, {
      letterId: id,
      workspaceId: String(existing.workspace_id),
      caller: ctx.caller,
      action: "submitted",
      details: { referenceNumber: existing.reference_number },
    });

    if (isApprover) {
      const targetRole = submittedByPresident
        ? "general_secretary"
        : "president";
      const targetLabel = submittedByPresident
        ? "General Secretary"
        : "President";

      await notifyLetterStakeholders(supabase, {
        workspaceId: String(existing.workspace_id),
        origin: req.nextUrl.origin,
        letterId: id,
        referenceNumber: String(existing.reference_number),
        subject: String(existing.subject),
        title: `Official Letter Awaiting ${targetLabel} Approval`,
        message: `${ctx.caller.fullName} signed and submitted letter ${existing.reference_number} for ${targetLabel} approval.`,
        targetRoles: [targetRole],
      });
    } else {
      await notifyLetterStakeholders(supabase, {
        workspaceId: String(existing.workspace_id),
        origin: req.nextUrl.origin,
        letterId: id,
        referenceNumber: String(existing.reference_number),
        subject: String(existing.subject),
        title: "Official Letter Awaiting President & General Secretary Approval",
        message: `${ctx.caller.fullName} (${ctx.caller.positionTitle || "Vice President"}) submitted letter ${existing.reference_number} for approval by both the President and General Secretary.`,
        targetRoles: ["president", "general_secretary"],
      });
    }

    return NextResponse.json({
      letter: mapOfficialLetterRow(updated as Record<string, unknown>),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to submit letter" },
      { status: 500 }
    );
  }
}
