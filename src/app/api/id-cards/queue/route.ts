import { NextRequest, NextResponse } from "next/server";
import { getIdCardCallerContext } from "@/lib/id-cards/auth";
import type { IdCardWorkflowStage } from "@/lib/id-cards/types";

export const dynamic = "force-dynamic";

const ALL_STAGES: IdCardWorkflowStage[] = [
  "intake_review",
  "eligibility_review",
  "payment_review",
  "print_queue",
  "ready_for_delivery",
  "delivered",
  "needs_correction",
  "rejected",
];

export async function GET(req: NextRequest) {
  try {
    const { supabase, caller, error, status } = await getIdCardCallerContext();
    if (!caller) {
      return NextResponse.json({ error }, { status: status ?? 403 });
    }

    const stageParam = req.nextUrl.searchParams.get("stage")?.trim() ?? "";
    const search = req.nextUrl.searchParams.get("q")?.trim().toLowerCase() ?? "";
    const tierFilter = req.nextUrl.searchParams.get("tier")?.trim() ?? "";
    const merchOnly = req.nextUrl.searchParams.get("merchOnly") === "1";
    const includeDetailId = req.nextUrl.searchParams.get("detailId")?.trim() ?? "";

    // Optional detail events lookup
    if (includeDetailId) {
      const { data: events, error: evErr } = await supabase
        .from("id_card_events")
        .select("id, application_id, actor_name, from_stage, to_stage, action, note, created_at")
        .eq("workspace_id", caller.workspaceId)
        .eq("application_id", includeDetailId)
        .order("created_at", { ascending: false });

      if (evErr) {
        return NextResponse.json({ error: evErr.message }, { status: 500 });
      }
      return NextResponse.json({ ok: true, events: events ?? [] });
    }

    // Fetch all applications in workspace (counts + queue filtering)
    const { data: allRows, error: appsErr } = await supabase
      .from("id_card_applications")
      .select(
        `id, workspace_id, reference_code, full_name, name_english, name_arabic,
         email, phone, university, faculty, department, date_of_birth, passport_number,
         membership_tier, card_fee, card_fee_egp, merch_total, total_amount, currency,
         profile_photo_path, eligibility_doc_path, proof_storage_path,
         payment_mode, instapay_reference, payment_status,
         workflow_stage, correction_return_stage, correction_reason, correction_note,
         correction_fields, correction_token, rejection_reason, print_batch_id, admin_notes,
         qr_code_value, qr_generated_at, issued_at, expires_at,
         created_at, updated_at`
      )
      .eq("workspace_id", caller.workspaceId)
      .order("created_at", { ascending: false });

    if (appsErr) {
      return NextResponse.json({ error: appsErr.message }, { status: 500 });
    }

    const rows = allRows ?? [];
    const counts: Record<string, number> = {};
    const oldestAt: Record<string, string | null> = {};
    for (const st of ALL_STAGES) {
      counts[st] = 0;
      oldestAt[st] = null;
    }

    for (const r of rows) {
      const st = String(r.workflow_stage ?? "intake_review");
      counts[st] = (counts[st] ?? 0) + 1;
      if (!oldestAt[st] || new Date(r.created_at) < new Date(oldestAt[st]!)) {
        oldestAt[st] = r.created_at;
      }
    }

    const appIds = rows.map((r) => r.id);
    const orderItemsByApp: Record<string, unknown[]> = {};
    if (appIds.length > 0) {
      const { data: oiRows } = await supabase
        .from("id_card_order_items")
        .select(
          "id, application_id, merch_item_id, category, item_name, variant_label, selected_size, quantity, unit_price, image_url"
        )
        .eq("workspace_id", caller.workspaceId)
        .in("application_id", appIds);

      for (const oi of oiRows ?? []) {
        const aid = String(oi.application_id);
        if (!orderItemsByApp[aid]) orderItemsByApp[aid] = [];
        orderItemsByApp[aid].push(oi);
      }
    }

    const filtered = rows
      .filter((r) => {
        if (stageParam && stageParam !== "all" && r.workflow_stage !== stageParam) {
          return false;
        }
        if (tierFilter && r.membership_tier !== tierFilter) {
          return false;
        }
        const items = orderItemsByApp[r.id] ?? [];
        if (merchOnly && items.length === 0) {
          return false;
        }
        if (search) {
          const hay = [
            r.reference_code,
            r.name_english,
            r.name_arabic,
            r.full_name,
            r.email,
            r.phone,
            r.university,
            r.faculty,
            r.department,
            r.instapay_reference,
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          if (!hay.includes(search)) return false;
        }
        return true;
      })
      .map((r) => ({
        ...r,
        card_fee: Number(r.card_fee ?? r.card_fee_egp ?? 100),
        merch_total: Number(r.merch_total ?? 0),
        total_amount: Number(r.total_amount ?? r.card_fee_egp ?? 100),
        currency: r.currency ?? "EGP",
        order_items: orderItemsByApp[r.id] ?? [],
      }));

    // Also fetch print batches summary
    const { data: batches } = await supabase
      .from("id_card_print_batches")
      .select("id, batch_code, card_count, normal_count, honorary_count, status, created_at, printed_at")
      .eq("workspace_id", caller.workspaceId)
      .order("created_at", { ascending: false })
      .limit(25);

    return NextResponse.json({
      ok: true,
      caller: {
        userId: caller.userId,
        fullName: caller.fullName,
        email: caller.email,
        positionTitle: caller.positionTitle,
        isAdmin: caller.isAdmin,
        roles: caller.roles,
      },
      counts,
      oldestAt,
      applications: filtered,
      batches: batches ?? [],
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load queue" },
      { status: 500 }
    );
  }
}
