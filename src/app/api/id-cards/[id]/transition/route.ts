import { NextRequest, NextResponse } from "next/server";
import { getIdCardCallerContext } from "@/lib/id-cards/auth";
import { getStageMeta, type IdCardWorkflowStage } from "@/lib/id-cards/types";

function generateCorrectionToken(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { supabase, caller, error, status } = await getIdCardCallerContext();
    if (!caller) {
      return NextResponse.json({ error }, { status: status ?? 403 });
    }

    const body = await req.json();
    const action = String(body.action ?? "").trim();
    const note = String(body.note ?? "").trim();
    const reason = String(body.reason ?? "").trim();
    const fields = Array.isArray(body.fields)
      ? body.fields.map((f: unknown) => String(f)).filter(Boolean)
      : [];

    const { data: app, error: fetchErr } = await supabase
      .from("id_card_applications")
      .select("id, workspace_id, workflow_stage, reference_code, payment_status")
      .eq("id", id)
      .eq("workspace_id", caller.workspaceId)
      .maybeSingle();

    if (fetchErr || !app) {
      return NextResponse.json({ error: "Application not found." }, { status: 404 });
    }

    const currentStage = app.workflow_stage as IdCardWorkflowStage;

    if (action !== "note" && !caller.canActOnStage(currentStage)) {
      return NextResponse.json(
        { error: `You are not assigned to act on stage: ${getStageMeta(currentStage).label}.` },
        { status: 403 }
      );
    }

    const now = new Date().toISOString();
    let patch: Record<string, unknown> = { updated_at: now };
    let nextStage: string = currentStage;
    let eventAction = action;
    let eventNote = note;

    if (action === "approve_forward") {
      const meta = getStageMeta(currentStage);
      if (!meta.nextStage) {
        return NextResponse.json(
          { error: "This stage has no forward transition." },
          { status: 400 }
        );
      }
      nextStage = meta.nextStage;
      patch.workflow_stage = nextStage;

      if (currentStage === "intake_review") {
        patch.intake_by = caller.userId;
        patch.intake_at = now;
      } else if (currentStage === "eligibility_review") {
        patch.eligibility_by = caller.userId;
        patch.eligibility_at = now;
      } else if (currentStage === "payment_review") {
        const exp = new Date(now);
        exp.setFullYear(exp.getFullYear() + 1);
        const qrUrl = `https://idcard.nsue.org/verify/${encodeURIComponent(app.reference_code)}`;

        patch.finance_by = caller.userId;
        patch.finance_at = now;
        patch.verified_by = caller.userId;
        patch.verified_at = now;
        patch.payment_status = "Verified by Treasurer";
        patch.card_status = "In Print Queue";
        patch.qr_code_value = qrUrl;
        patch.qr_generated_at = now;
        patch.issued_at = now;
        patch.expires_at = exp.toISOString();
      } else if (currentStage === "print_queue") {
        patch.printed_by = caller.userId;
        patch.printed_at = now;
        patch.card_status = "Printed";
      } else if (currentStage === "ready_for_delivery") {
        patch.delivered_by = caller.userId;
        patch.delivered_at = now;
        patch.card_status = "Issued";
      }

      eventAction = "approved";
      eventNote = note || `Advanced from ${meta.label} to ${getStageMeta(nextStage).label}.`;
    } else if (action === "request_correction") {
      if (!reason) {
        return NextResponse.json(
          { error: "Please select or enter a correction reason." },
          { status: 400 }
        );
      }
      nextStage = "needs_correction";
      patch = {
        ...patch,
        workflow_stage: "needs_correction",
        correction_return_stage: currentStage,
        correction_reason: reason,
        correction_note: note || null,
        correction_fields: fields,
        correction_token: generateCorrectionToken(),
        correction_requested_at: now,
      };
      eventAction = "correction_requested";
      eventNote = note ? `${reason} — ${note}` : reason;
    } else if (action === "reject") {
      if (!reason) {
        return NextResponse.json(
          { error: "Please provide a reason for rejecting this application." },
          { status: 400 }
        );
      }
      nextStage = "rejected";
      patch = {
        ...patch,
        workflow_stage: "rejected",
        rejection_reason: reason,
        payment_status: "Rejected",
      };
      eventAction = "rejected";
      eventNote = note ? `${reason} — ${note}` : reason;
    } else if (action === "override_stage" && caller.isAdmin) {
      const targetStage = String(body.targetStage ?? "").trim();
      if (!targetStage) {
        return NextResponse.json({ error: "targetStage is required." }, { status: 400 });
      }
      nextStage = targetStage;
      patch.workflow_stage = targetStage;
      eventAction = "stage_override";
      eventNote = note || `Admin moved application to ${getStageMeta(targetStage).label}.`;
    } else if (action === "note") {
      if (!note) {
        return NextResponse.json({ error: "Note text is required." }, { status: 400 });
      }
      patch.admin_notes = note;
      eventAction = "note";
      eventNote = note;
    } else {
      return NextResponse.json({ error: "Unsupported transition action." }, { status: 400 });
    }

    const { error: updErr } = await supabase
      .from("id_card_applications")
      .update(patch)
      .eq("id", id)
      .eq("workspace_id", caller.workspaceId);

    if (updErr) {
      return NextResponse.json({ error: updErr.message }, { status: 400 });
    }

    await supabase.from("id_card_events").insert({
      workspace_id: caller.workspaceId,
      application_id: id,
      actor_id: caller.userId,
      actor_name: caller.fullName,
      from_stage: currentStage,
      to_stage: nextStage,
      action: eventAction,
      note: eventNote,
    });

    return NextResponse.json({
      ok: true,
      id,
      workflow_stage: nextStage,
      correction_token: (patch.correction_token as string | undefined) ?? undefined,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Transition failed" },
      { status: 500 }
    );
  }
}
