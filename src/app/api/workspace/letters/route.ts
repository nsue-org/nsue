import { NextRequest, NextResponse } from "next/server";
import {
  appendLetterAuditLog,
  getCallerExecutiveContext,
  getDefaultSignatoryNames,
} from "@/lib/workspace/letters-server";
import { mapOfficialLetterRow } from "@/lib/workspace/letters-types";

export async function GET(req: NextRequest) {
  try {
    const workspaceId = req.nextUrl.searchParams.get("workspaceId")?.trim() ?? "";
    if (!workspaceId) {
      return NextResponse.json(
        { error: "workspaceId is required" },
        { status: 400 }
      );
    }

    const { supabase, caller, error, status } =
      await getCallerExecutiveContext(workspaceId);
    if (!caller) {
      return NextResponse.json({ error }, { status: status ?? 403 });
    }
    if (!caller.isLetterAuthor) {
      return NextResponse.json(
        {
          error:
            "Forbidden: Official Correspondence is restricted to the President, Vice President, and General Secretary.",
        },
        { status: 403 }
      );
    }

    const isApprover = caller.isGeneralSecretary || caller.isPresident;
    let query = supabase
      .from("official_letters")
      .select("*")
      .eq("workspace_id", workspaceId);

    if (!isApprover && caller.isVicePresident) {
      query = query.eq("created_by", caller.userId);
    }

    const { data, error: queryError } = await query.order("created_at", {
      ascending: false,
    });

    if (queryError) {
      return NextResponse.json({ error: queryError.message }, { status: 500 });
    }

    const defaults = await getDefaultSignatoryNames(supabase, workspaceId);

    return NextResponse.json({
      letters: (data ?? []).map((row) =>
        mapOfficialLetterRow(row as Record<string, unknown>)
      ),
      permissions: {
        canCreate: caller.isLetterAuthor,
        canApproveAsPresident: caller.isPresident,
        canApproveAsGeneralSecretary: caller.isGeneralSecretary,
        canApplyStamp: isApprover,
      },
      defaults,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load letters" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const workspaceId = String(body.workspaceId ?? "").trim();
    const sessionCode = String(body.sessionCode ?? "26/27").trim() || "26/27";

    if (!workspaceId) {
      return NextResponse.json(
        { error: "workspaceId is required" },
        { status: 400 }
      );
    }

    const { supabase, caller, error, status } =
      await getCallerExecutiveContext(workspaceId);
    if (!caller) {
      return NextResponse.json({ error }, { status: status ?? 403 });
    }
    if (!caller.isLetterAuthor) {
      return NextResponse.json(
        {
          error:
            "Only the President, Vice President, or General Secretary can create official letters.",
        },
        { status: 403 }
      );
    }

    const { data: seqData, error: seqError } = await supabase.rpc(
      "next_letter_reference_number",
      {
        ws_id: workspaceId,
        p_session_code: sessionCode,
      }
    );

    if (seqError || !seqData || !Array.isArray(seqData) || seqData.length === 0) {
      return NextResponse.json(
        {
          error:
            seqError?.message ??
            "Failed to allocate unique NSUE reference number",
        },
        { status: 500 }
      );
    }

    const allocated = seqData[0] as {
      sequence_number: number;
      reference_number: string;
    };

    const defaults = await getDefaultSignatoryNames(supabase, workspaceId);
    const todayIso = new Date().toISOString().slice(0, 10);
    const nowIso = new Date().toISOString();

    const isApprover = caller.isPresident || caller.isGeneralSecretary;

    const { data: created, error: insertError } = await supabase
      .from("official_letters")
      .insert({
        workspace_id: workspaceId,
        reference_number: allocated.reference_number,
        session_code: sessionCode,
        sequence_number: allocated.sequence_number,
        letter_date: String(body.letterDate ?? todayIso).slice(0, 10),
        recipient_name: String(body.recipientName ?? ""),
        recipient_institution: "",
        recipient_extra: "",
        subject: String(body.subject ?? ""),
        body_html: String(body.bodyHtml ?? ""),
        president_name: defaults.presidentName,
        general_secretary_name: defaults.generalSecretaryName,
        include_stamp: isApprover ? Boolean(body.includeStamp ?? false) : false,
        status: "draft",
        is_locked: false,
        version_number: 1,
        created_by: caller.userId,
        created_by_name: caller.fullName,
        president_approved_by: caller.isPresident ? caller.userId : null,
        president_approved_name: caller.isPresident ? caller.fullName : null,
        president_approved_at: caller.isPresident ? nowIso : null,
        gs_approved_by: caller.isGeneralSecretary ? caller.userId : null,
        gs_approved_name: caller.isGeneralSecretary ? caller.fullName : null,
        gs_approved_at: caller.isGeneralSecretary ? nowIso : null,
      })
      .select("*")
      .single();

    if (insertError || !created) {
      return NextResponse.json(
        { error: insertError?.message ?? "Failed to create draft letter" },
        { status: 500 }
      );
    }

    const letter = mapOfficialLetterRow(created as Record<string, unknown>);
    await appendLetterAuditLog(supabase, {
      letterId: letter.id,
      workspaceId,
      caller,
      action: "created",
      details: { referenceNumber: letter.referenceNumber },
    });

    return NextResponse.json({ letter }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create letter" },
      { status: 500 }
    );
  }
}
