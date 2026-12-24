import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { resolveIdCardWorkspaceId } from "@/lib/id-cards/auth";

function generateReferenceCode(): string {
  const bytes = new Uint8Array(3);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
  return `NSUE-ID-${hex}`;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    const nameEnglish = String(body.nameEnglish ?? "").trim();
    const nameArabic = String(body.nameArabic ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const phone = String(body.phone ?? "").trim();
    const university = String(body.university ?? "").trim();
    const faculty = String(body.faculty ?? "").trim();
    const department = String(body.department ?? "").trim();
    const dateOfBirth = String(body.dateOfBirth ?? "").trim() || null;
    const passportNumber = String(body.passportNumber ?? "").trim().toUpperCase();
    const membershipTier = body.membershipTier === "honorary" ? "honorary" : "normal";
    const profilePhotoPath = String(body.profilePhotoPath ?? "").trim();
    const eligibilityDocPath = String(body.eligibilityDocPath ?? "").trim();
    const paymentMode =
      body.paymentMode === "pay_now_instapay" ? "pay_now_instapay" : "pay_later";
    const instapayReference = String(body.instapayReference ?? "").trim();
    const proofStoragePath = String(body.proofStoragePath ?? "").trim();
    const draftId = String(body.draftId ?? "").trim();

    const rawMerch = Array.isArray(body.merchItems) ? body.merchItems : [];
    const merchItems = rawMerch
      .filter(
        (m: Record<string, unknown>) =>
          typeof m?.merchItemId === "string" &&
          /^[0-9a-f-]{36}$/i.test(String(m.merchItemId))
      )
      .map((m: Record<string, unknown>) => ({
        merch_item_id: String(m.merchItemId),
        selected_size: m.selectedSize ? String(m.selectedSize).slice(0, 20) : null,
        quantity: Math.max(1, Math.min(10, Number(m.quantity ?? 1) || 1)),
      }));

    if (nameEnglish.length < 2) {
      return NextResponse.json({ error: "English full name is required." }, { status: 400 });
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "A valid email address is required." }, { status: 400 });
    }
    if (!university) {
      return NextResponse.json({ error: "University / institution is required." }, { status: 400 });
    }
    if (!eligibilityDocPath) {
      return NextResponse.json(
        { error: "Please upload your Student ID or Attestation Letter (إفادة قيد دراسي)." },
        { status: 400 }
      );
    }
    if (!profilePhotoPath) {
      return NextResponse.json(
        { error: "Please upload a clean profile photo for your ID card." },
        { status: 400 }
      );
    }
    if (paymentMode === "pay_now_instapay" && !proofStoragePath && !instapayReference) {
      return NextResponse.json(
        { error: "Please upload your InstaPay receipt screenshot or choose Pay Later." },
        { status: 400 }
      );
    }

    const supabase = await createSupabaseServerClient();
    const workspaceId = await resolveIdCardWorkspaceId(supabase);
    if (!workspaceId) {
      return NextResponse.json({ error: "Workspace not found." }, { status: 500 });
    }

    const referenceCode = generateReferenceCode();

    const { data, error } = await supabase.rpc("create_nsue_id_card_application_v2", {
      p_workspace_id: workspaceId,
      p_reference_code: referenceCode,
      p_name_english: nameEnglish,
      p_name_arabic: nameArabic,
      p_email: email,
      p_phone: phone,
      p_university: university,
      p_faculty: faculty,
      p_department: department,
      p_date_of_birth: dateOfBirth,
      p_passport_number: passportNumber,
      p_membership_tier: membershipTier,
      p_profile_photo_path: profilePhotoPath,
      p_eligibility_doc_path: eligibilityDocPath,
      p_payment_mode: paymentMode,
      p_instapay_reference: instapayReference,
      p_proof_storage_path: proofStoragePath,
      p_draft_id: draftId,
      p_merch_items: merchItems,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true, application: data }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not submit ID card application" },
      { status: 500 }
    );
  }
}
