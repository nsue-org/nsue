import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { resolveIdCardWorkspaceId } from "@/lib/id-cards/auth";

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);
const MAX_BYTES = 8 * 1024 * 1024;

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80) || "file";
}

async function uploadCorrectionFile(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  workspaceId: string,
  refCode: string,
  slot: string,
  file: File
): Promise<string> {
  if (file.size > MAX_BYTES) {
    throw new Error(`${slot} must be 8 MB or smaller.`);
  }
  if (file.type && !ALLOWED_TYPES.has(file.type)) {
    throw new Error(`${slot} must be JPG, PNG, WebP, or PDF.`);
  }
  const path = `${workspaceId}/corrections/${refCode}/${slot}-${crypto.randomUUID()}-${sanitizeFileName(file.name)}`;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const { error } = await supabase.storage
    .from("nsue-id-proofs")
    .upload(path, bytes, { contentType: file.type || "image/jpeg", upsert: false });
  if (error) {
    throw new Error(`Upload failed for ${slot}: ${error.message}`);
  }
  return path;
}

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const referenceCode = String(form.get("referenceCode") ?? "").trim().toUpperCase();
    const correctionToken = String(form.get("correctionToken") ?? "").trim();
    const instapayReference = String(form.get("instapayReference") ?? "").trim();

    if (!referenceCode || !correctionToken) {
      return NextResponse.json(
        { error: "Reference code and correction token are required." },
        { status: 400 }
      );
    }

    const supabase = await createSupabaseServerClient();
    const workspaceId = await resolveIdCardWorkspaceId(supabase);
    if (!workspaceId) {
      return NextResponse.json({ error: "Workspace not found." }, { status: 500 });
    }

    const photoFile = form.get("profilePhoto");
    const eligFile = form.get("eligibilityDoc");
    const proofFile = form.get("paymentProof");

    const profilePhotoPath =
      photoFile instanceof File && photoFile.size > 0
        ? await uploadCorrectionFile(supabase, workspaceId, referenceCode, "profile_photo", photoFile)
        : null;
    const eligibilityDocPath =
      eligFile instanceof File && eligFile.size > 0
        ? await uploadCorrectionFile(supabase, workspaceId, referenceCode, "eligibility_doc", eligFile)
        : null;
    const proofStoragePath =
      proofFile instanceof File && proofFile.size > 0
        ? await uploadCorrectionFile(supabase, workspaceId, referenceCode, "payment_proof", proofFile)
        : null;

    if (!profilePhotoPath && !eligibilityDocPath && !proofStoragePath && !instapayReference) {
      return NextResponse.json(
        { error: "Please upload at least one corrected document or InstaPay reference." },
        { status: 400 }
      );
    }

    const { data, error } = await supabase.rpc("resubmit_nsue_id_card_correction", {
      p_reference_code: referenceCode,
      p_correction_token: correctionToken,
      p_profile_photo_path: profilePhotoPath,
      p_eligibility_doc_path: eligibilityDocPath,
      p_proof_storage_path: proofStoragePath,
      p_instapay_reference: instapayReference || null,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (!data) {
      return NextResponse.json(
        { error: "Correction link is invalid or already resolved." },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true, result: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not resubmit correction" },
      { status: 500 }
    );
  }
}
