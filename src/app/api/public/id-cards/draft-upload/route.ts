import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { resolveIdCardWorkspaceId } from "@/lib/id-cards/auth";

const ALLOWED_SLOTS = new Set(["profile_photo", "eligibility_doc", "payment_proof"]);
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);
const MAX_BYTES = 8 * 1024 * 1024;

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80) || "upload";
}

function sanitizeDraftId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) || crypto.randomUUID();
}

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const slot = String(form.get("slot") ?? "").trim();
    const draftId = sanitizeDraftId(String(form.get("draftId") ?? ""));
    const file = form.get("file");

    if (!ALLOWED_SLOTS.has(slot)) {
      return NextResponse.json({ error: "Invalid upload slot." }, { status: 400 });
    }
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: "File is required." }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: "File must be 8 MB or smaller." }, { status: 400 });
    }
    if (file.type && !ALLOWED_MIME_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Accepted formats: JPG, PNG, WebP, or PDF." },
        { status: 400 }
      );
    }
    if (slot === "profile_photo" && file.type === "application/pdf") {
      return NextResponse.json(
        { error: "Profile photo must be an image (JPG, PNG, or WebP)." },
        { status: 400 }
      );
    }

    const supabase = await createSupabaseServerClient();
    const workspaceId = await resolveIdCardWorkspaceId(supabase);
    if (!workspaceId) {
      return NextResponse.json({ error: "Workspace not found." }, { status: 500 });
    }

    const safeName = sanitizeFileName(file.name);
    const storagePath = `${workspaceId}/drafts/${draftId}/${slot}-${crypto.randomUUID()}-${safeName}`;
    const bytes = new Uint8Array(await file.arrayBuffer());

    const { error: uploadErr } = await supabase.storage
      .from("nsue-id-proofs")
      .upload(storagePath, bytes, {
        contentType: file.type || "image/jpeg",
        upsert: false,
      });

    if (uploadErr) {
      return NextResponse.json(
        { error: `Upload failed: ${uploadErr.message}` },
        { status: 400 }
      );
    }

    return NextResponse.json({
      ok: true,
      slot,
      storagePath,
      fileName: file.name,
      mimeType: file.type || "image/jpeg",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not upload draft file" },
      { status: 500 }
    );
  }
}
