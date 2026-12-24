import { NextRequest, NextResponse } from "next/server";
import { getIdCardCallerContext } from "@/lib/id-cards/auth";
import { buildIdCardBatchPdf, type PrintSheetCardItem } from "@/lib/id-cards/print-sheet";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { supabase, caller, error, status } = await getIdCardCallerContext();
    if (!caller) {
      return NextResponse.json({ error }, { status: status ?? 403 });
    }
    if (!caller.isAdmin && !caller.roles.includes("printer")) {
      return NextResponse.json(
        { error: "Only the Print Coordinator or Admin can download print sheets." },
        { status: 403 }
      );
    }

    const { data: batch } = await supabase
      .from("id_card_print_batches")
      .select("id, batch_code")
      .eq("id", id)
      .eq("workspace_id", caller.workspaceId)
      .maybeSingle();

    if (!batch) {
      return NextResponse.json({ error: "Print batch not found." }, { status: 404 });
    }

    const { data: apps } = await supabase
      .from("id_card_applications")
      .select(
        "id, reference_code, name_english, full_name, name_arabic, university, faculty, department, membership_tier, passport_or_iqama_last4, profile_photo_path"
      )
      .eq("workspace_id", caller.workspaceId)
      .eq("print_batch_id", id)
      .order("membership_tier", { ascending: false })
      .order("created_at", { ascending: true });

    const appRows = apps ?? [];
    const appIds = appRows.map((a) => a.id);

    const merchByApp: Record<string, string[]> = {};
    if (appIds.length > 0) {
      const { data: items } = await supabase
        .from("id_card_order_items")
        .select("application_id, item_name, variant_label, selected_size, quantity")
        .eq("workspace_id", caller.workspaceId)
        .in("application_id", appIds);

      for (const item of items ?? []) {
        const key = String(item.application_id);
        if (!merchByApp[key]) merchByApp[key] = [];
        const label = [
          item.quantity > 1 ? `${item.quantity}x` : "",
          item.variant_label || item.item_name,
          item.selected_size ? `(${item.selected_size})` : "",
        ]
          .filter(Boolean)
          .join(" ");
        merchByApp[key].push(label);
      }
    }

    const sheetCards: PrintSheetCardItem[] = await Promise.all(
      appRows.map(async (app) => {
        let photoBytes: Uint8Array | null = null;
        let photoMime: string | null = null;
        if (app.profile_photo_path) {
          try {
            const { data: blob } = await supabase.storage
              .from("nsue-id-proofs")
              .download(app.profile_photo_path);
            if (blob) {
              photoBytes = new Uint8Array(await blob.arrayBuffer());
              photoMime = blob.type || null;
            }
          } catch {
            // Skip broken photo gracefully so batch PDF still downloads
          }
        }
        return {
          reference_code: app.reference_code,
          name_english: app.name_english || app.full_name,
          name_arabic: app.name_arabic,
          university: app.university,
          faculty: app.faculty,
          department: app.department,
          membership_tier: app.membership_tier === "honorary" ? "honorary" : "normal",
          passport_last4: app.passport_or_iqama_last4,
          merch_summary: (merchByApp[app.id] ?? []).join(", "),
          photo_bytes: photoBytes,
          photo_mime: photoMime,
        };
      })
    );

    const pdfBytes = await buildIdCardBatchPdf(batch.batch_code, sheetCards);
    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${batch.batch_code}.pdf"`,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to generate PDF batch" },
      { status: 500 }
    );
  }
}
