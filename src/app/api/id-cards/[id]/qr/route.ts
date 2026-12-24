import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import { getIdCardCallerContext } from "@/lib/id-cards/auth";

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

    const { data: app } = await supabase
      .from("id_card_applications")
      .select("reference_code, qr_code_value")
      .eq("id", id)
      .eq("workspace_id", caller.workspaceId)
      .maybeSingle();

    if (!app) {
      return NextResponse.json({ error: "Application not found" }, { status: 404 });
    }

    const qrValue =
      app.qr_code_value ||
      `https://idcard.nsue.org/verify/${encodeURIComponent(app.reference_code)}`;

    const svg = await QRCode.toString(qrValue, {
      type: "svg",
      margin: 1,
      width: 240,
      color: { dark: "#000000", light: "#ffffff" },
      errorCorrectionLevel: "M",
    });

    return new NextResponse(svg, {
      status: 200,
      headers: {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not generate QR code" },
      { status: 500 }
    );
  }
}
