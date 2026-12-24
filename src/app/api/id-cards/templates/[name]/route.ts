import { NextRequest, NextResponse } from "next/server";
import { getIdCardCallerContext } from "@/lib/id-cards/auth";
import { PRIVATE_ID_CARD_TEMPLATES_WEBP } from "@/lib/id-cards/private-templates";

export const dynamic = "force-dynamic";

const ALLOWED_FILES = new Set([
  "member-front.png",
  "honorary-front.png",
  "member-back.png",
  "honorary-back.png",
]);

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ name: string }> }
) {
  try {
    const { name } = await context.params;
    if (!ALLOWED_FILES.has(name)) {
      return NextResponse.json({ error: "Template not found" }, { status: 404 });
    }

    const { supabase, caller, error, status } = await getIdCardCallerContext();
    if (!caller) {
      return NextResponse.json({ error }, { status: status ?? 403 });
    }
    if (!caller.isAdmin && !caller.roles.includes("printer")) {
      return NextResponse.json(
        { error: "Forbidden: Print Coordinator or Admin access required." },
        { status: 403 }
      );
    }

    // 1. Check if Admin uploaded a custom override to private Supabase Storage
    const storagePath = `${caller.workspaceId}/${name}`;
    const { data: blob, error: dlErr } = await supabase.storage
      .from("nsue-id-templates")
      .download(storagePath);

    if (!dlErr && blob) {
      const bytes = new Uint8Array(await blob.arrayBuffer());
      return new NextResponse(Buffer.from(bytes), {
        status: 200,
        headers: {
          "Content-Type": "image/png",
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    // 2. Built-in server-only 600 DPI WebP fallback (zero manual upload required)
    const webpB64 = PRIVATE_ID_CARD_TEMPLATES_WEBP[name];
    if (!webpB64) {
      return NextResponse.json({ error: "Private template missing." }, { status: 404 });
    }

    const fallbackBytes = Buffer.from(webpB64, "base64");
    return new NextResponse(fallbackBytes, {
      status: 200,
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not load template" },
      { status: 500 }
    );
  }
}
