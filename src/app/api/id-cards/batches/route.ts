import { NextRequest, NextResponse } from "next/server";
import { getIdCardCallerContext } from "@/lib/id-cards/auth";

export async function POST(req: NextRequest) {
  try {
    const { supabase, caller, error, status } = await getIdCardCallerContext();
    if (!caller) {
      return NextResponse.json({ error }, { status: status ?? 403 });
    }
    if (!caller.isAdmin && !caller.roles.includes("printer")) {
      return NextResponse.json(
        { error: "Only the Print Coordinator or Admin can manage print batches." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const action = String(body.action ?? "create").trim();

    if (action === "mark_printed") {
      const batchId = String(body.batchId ?? "").trim();
      if (!batchId) {
        return NextResponse.json({ error: "batchId is required." }, { status: 400 });
      }
      const now = new Date().toISOString();

      await supabase
        .from("id_card_print_batches")
        .update({ status: "printed", printed_at: now })
        .eq("id", batchId)
        .eq("workspace_id", caller.workspaceId);

      const { data: batchApps } = await supabase
        .from("id_card_applications")
        .select("id, workflow_stage")
        .eq("workspace_id", caller.workspaceId)
        .eq("print_batch_id", batchId)
        .eq("workflow_stage", "print_queue");

      if (batchApps && batchApps.length > 0) {
        const ids = batchApps.map((a) => a.id);
        await supabase
          .from("id_card_applications")
          .update({
            workflow_stage: "ready_for_delivery",
            card_status: "Printed",
            printed_by: caller.userId,
            printed_at: now,
            updated_at: now,
          })
          .in("id", ids)
          .eq("workspace_id", caller.workspaceId);

        await supabase.from("id_card_events").insert(
          ids.map((applicationId) => ({
            workspace_id: caller.workspaceId,
            application_id: applicationId,
            actor_id: caller.userId,
            actor_name: caller.fullName,
            from_stage: "print_queue",
            to_stage: "ready_for_delivery",
            action: "printed",
            note: "Batch marked printed and sent to Delivery Coordinator.",
          }))
        );
      }

      return NextResponse.json({
        ok: true,
        movedCount: batchApps?.length ?? 0,
      });
    }

    // Create batch from selected print_queue applications
    const applicationIds: string[] = Array.isArray(body.applicationIds)
      ? body.applicationIds.map((x: unknown) => String(x)).filter(Boolean)
      : [];

    if (applicationIds.length === 0) {
      return NextResponse.json(
        { error: "Select at least one application in the Print Queue." },
        { status: 400 }
      );
    }

    const { data: apps, error: appsErr } = await supabase
      .from("id_card_applications")
      .select("id, membership_tier, workflow_stage")
      .eq("workspace_id", caller.workspaceId)
      .in("id", applicationIds)
      .eq("workflow_stage", "print_queue");

    if (appsErr || !apps || apps.length === 0) {
      return NextResponse.json(
        { error: "No eligible Print Queue applications found." },
        { status: 400 }
      );
    }

    const normalCount = apps.filter((a) => a.membership_tier !== "honorary").length;
    const honoraryCount = apps.filter((a) => a.membership_tier === "honorary").length;
    const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
    const year = new Date().getFullYear();
    const batchCode = `NSUE-BATCH-${year}-${suffix}`;

    const { data: batch, error: batchErr } = await supabase
      .from("id_card_print_batches")
      .insert({
        workspace_id: caller.workspaceId,
        batch_code: batchCode,
        card_count: apps.length,
        normal_count: normalCount,
        honorary_count: honoraryCount,
        status: "created",
        created_by: caller.userId,
      })
      .select("id, batch_code, card_count, normal_count, honorary_count, status, created_at")
      .single();

    if (batchErr || !batch) {
      return NextResponse.json(
        { error: batchErr?.message ?? "Failed to create batch." },
        { status: 400 }
      );
    }

    const matchedIds = apps.map((a) => a.id);
    await supabase
      .from("id_card_applications")
      .update({ print_batch_id: batch.id, updated_at: new Date().toISOString() })
      .in("id", matchedIds)
      .eq("workspace_id", caller.workspaceId);

    await supabase.from("id_card_events").insert(
      matchedIds.map((applicationId) => ({
        workspace_id: caller.workspaceId,
        application_id: applicationId,
        actor_id: caller.userId,
        actor_name: caller.fullName,
        from_stage: "print_queue",
        to_stage: "print_queue",
        action: "batched",
        note: `Added to print batch ${batchCode}.`,
      }))
    );

    return NextResponse.json({ ok: true, batch }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Batch action failed" },
      { status: 500 }
    );
  }
}
