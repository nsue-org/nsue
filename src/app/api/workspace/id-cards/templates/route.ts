import { NextRequest, NextResponse } from "next/server";
import { getIdCardCallerContext } from "@/lib/id-cards/auth";

export const dynamic = "force-dynamic";

const TEMPLATE_NAMES = [
  "member-front.png",
  "honorary-front.png",
  "member-back.png",
  "honorary-back.png",
] as const;

export async function GET(req: NextRequest) {
  const wsId = req.nextUrl.searchParams.get("workspaceId")?.trim() || null;
  const { supabase, caller, error, status } = await getIdCardCallerContext(wsId);
  if (!caller) return NextResponse.json({ error }, { status: status ?? 403 });
  if (!caller.isAdmin) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { data: files } = await supabase.storage
    .from("nsue-id-templates")
    .list(caller.workspaceId);

  const present = new Set((files ?? []).map((f) => f.name));
  return NextResponse.json({
    ok: true,
    templates: TEMPLATE_NAMES.map((name) => ({ name, uploaded: present.has(name) })),
  });
}

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const wsId = String(form.get("workspaceId") ?? "").trim() || null;
    const name = String(form.get("name") ?? "").trim();
    const file = form.get("file");

    if (!TEMPLATE_NAMES.includes(name as (typeof TEMPLATE_NAMES)[number])) {
      return NextResponse.json({ error: "Invalid template name." }, { status: 400 });
    }
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: "PNG file required." }, { status: 400 });
    }

    const { supabase, caller, error, status } = await getIdCardCallerContext(wsId);
    if (!caller) return NextResponse.json({ error }, { status: status ?? 403 });
    if (!caller.isAdmin) {
      return NextResponse.json({ error: "Admin access required." }, { status: 403 });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const path = `${caller.workspaceId}/${name}`;
    const { error: upErr } = await supabase.storage
      .from("nsue-id-templates")
      .upload(path, bytes, { contentType: "image/png", upsert: true });

    if (upErr) {
      return NextResponse.json({ error: upErr.message }, { status: 400 });
    }
    return NextResponse.json({ ok: true, name });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Upload failed" },
      { status: 500 }
    );
  }
}
