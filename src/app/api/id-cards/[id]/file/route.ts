import { NextRequest, NextResponse } from "next/server";
import { getIdCardCallerContext } from "@/lib/id-cards/auth";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const kind = req.nextUrl.searchParams.get("kind")?.trim() ?? "";
    const { supabase, caller, error, status } = await getIdCardCallerContext();
    if (!caller) {
      return NextResponse.json({ error }, { status: status ?? 403 });
    }

    const { data: app, error: appErr } = await supabase
      .from("id_card_applications")
      .select("profile_photo_path, eligibility_doc_path, proof_storage_path")
      .eq("id", id)
      .eq("workspace_id", caller.workspaceId)
      .maybeSingle();

    if (appErr || !app) {
      return NextResponse.json({ error: "Application not found." }, { status: 404 });
    }

    let path: string | null = null;
    if (kind === "profile_photo") path = app.profile_photo_path;
    else if (kind === "eligibility_doc") path = app.eligibility_doc_path;
    else if (kind === "payment_proof") path = app.proof_storage_path;
    else {
      return NextResponse.json({ error: "Invalid file kind." }, { status: 400 });
    }

    if (!path) {
      return NextResponse.json({ error: "File not uploaded." }, { status: 404 });
    }

    const { data: signed, error: signErr } = await supabase.storage
      .from("nsue-id-proofs")
      .createSignedUrl(path, 300);

    if (signErr || !signed?.signedUrl) {
      return NextResponse.json(
        { error: signErr?.message ?? "Could not generate signed URL." },
        { status: 400 }
      );
    }

    return NextResponse.json({ ok: true, url: signed.signedUrl });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load file" },
      { status: 500 }
    );
  }
}
