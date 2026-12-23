import { NextRequest, NextResponse } from "next/server";
import {
  appendLetterAuditLog,
  getCallerExecutiveContext,
} from "@/lib/workspace/letters-server";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const logOnly = req.nextUrl.searchParams.get("logOnly") === "1";
    const { createSupabaseServerClient } = await import("@/lib/supabase/server");
    const supabase = await createSupabaseServerClient();

    const { data: letter } = await supabase
      .from("official_letters")
      .select("id, workspace_id, reference_number, pdf_storage_path, status, created_by")
      .eq("id", id)
      .maybeSingle();

    if (!letter) {
      return NextResponse.json({ error: "Letter not found" }, { status: 404 });
    }

    const ctx = await getCallerExecutiveContext(String(letter.workspace_id));
    const isApprover = Boolean(
      ctx.caller && (ctx.caller.isPresident || ctx.caller.isGeneralSecretary)
    );
    const isVpOwner = Boolean(
      ctx.caller &&
        ctx.caller.isVicePresident &&
        letter.created_by === ctx.caller.userId
    );
    if (!ctx.caller || (!isApprover && !isVpOwner)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (logOnly) {
      await appendLetterAuditLog(supabase, {
        letterId: id,
        workspaceId: String(letter.workspace_id),
        caller: ctx.caller,
        action: "pdf_downloaded",
        details: { referenceNumber: letter.reference_number },
      });
      return NextResponse.json({ logged: true });
    }

    if (!letter.pdf_storage_path) {
      return NextResponse.json(
        { error: "Archived PDF not yet generated" },
        { status: 404 }
      );
    }

    const { data: signed, error: signErr } = await supabase.storage
      .from("official-letters")
      .createSignedUrl(String(letter.pdf_storage_path), 120);

    if (signErr || !signed?.signedUrl) {
      return NextResponse.json(
        { error: signErr?.message ?? "Failed to create PDF download link" },
        { status: 500 }
      );
    }

    await appendLetterAuditLog(supabase, {
      letterId: id,
      workspaceId: String(letter.workspace_id),
      caller: ctx.caller,
      action: "pdf_downloaded",
      details: { referenceNumber: letter.reference_number },
    });

    return NextResponse.json({ url: signed.signedUrl });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to retrieve PDF" },
      { status: 500 }
    );
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { createSupabaseServerClient } = await import("@/lib/supabase/server");
    const supabase = await createSupabaseServerClient();

    const { data: letter } = await supabase
      .from("official_letters")
      .select("id, workspace_id, reference_number, status, is_locked, pdf_storage_path")
      .eq("id", id)
      .maybeSingle();

    if (!letter) {
      return NextResponse.json({ error: "Letter not found" }, { status: 404 });
    }
    if (letter.status !== "approved" || !letter.is_locked) {
      return NextResponse.json(
        { error: "Only approved letters can be archived as permanent PDFs." },
        { status: 400 }
      );
    }
    if (letter.pdf_storage_path) {
      return NextResponse.json({ pdfStoragePath: letter.pdf_storage_path });
    }

    const ctx = await getCallerExecutiveContext(String(letter.workspace_id));
    if (!ctx.caller || (!ctx.caller.isPresident && !ctx.caller.isGeneralSecretary)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "PDF file is required" }, { status: 400 });
    }

    const safeRef = String(letter.reference_number).replace(/[^a-zA-Z0-9_-]/g, "_");
    const storagePath = `${letter.workspace_id}/${letter.id}/${safeRef}.pdf`;
    const bytes = new Uint8Array(await file.arrayBuffer());

    const { error: uploadErr } = await supabase.storage
      .from("official-letters")
      .upload(storagePath, bytes, {
        contentType: "application/pdf",
        upsert: false,
      });

    if (uploadErr && !uploadErr.message.toLowerCase().includes("already exists")) {
      return NextResponse.json({ error: uploadErr.message }, { status: 500 });
    }

    const { error: updateErr } = await supabase
      .from("official_letters")
      .update({ pdf_storage_path: storagePath })
      .eq("id", id);

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 });
    }

    return NextResponse.json({ pdfStoragePath: storagePath });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to archive PDF" },
      { status: 500 }
    );
  }
}
