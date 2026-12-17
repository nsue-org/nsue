import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const fullName = String(body.fullName ?? "").trim();
    const university = String(body.university ?? "").trim();
    const phone = String(body.phone ?? "").trim();
    const concern = String(body.concern ?? "").trim();
    const suggestedSolution = String(body.suggestedSolution ?? "").trim();

    if (fullName.length < 2) {
      return NextResponse.json(
        { error: "Full name is required." },
        { status: 400 }
      );
    }
    if (!university) {
      return NextResponse.json(
        { error: "University / school is required." },
        { status: 400 }
      );
    }
    if (!concern) {
      return NextResponse.json(
        { error: "Please describe the problem or concern." },
        { status: 400 }
      );
    }
    if (!suggestedSolution) {
      return NextResponse.json(
        { error: "Please share what you think should be done to address this problem." },
        { status: 400 }
      );
    }

    const supabase = await createSupabaseServerClient();
    const { data: ws } = await supabase
      .from("public_site_settings")
      .select("workspace_id")
      .limit(1)
      .maybeSingle();

    if (!ws?.workspace_id) {
      return NextResponse.json(
        { error: "NSUE workspace configuration not found." },
        { status: 500 }
      );
    }

    const { error } = await supabase
      .from("west_african_conference_concerns")
      .insert({
        workspace_id: ws.workspace_id,
        full_name: fullName,
        university,
        phone: phone || null,
        concern,
        suggested_solution: suggestedSolution,
      });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Could not submit your conference concern.",
      },
      { status: 500 }
    );
  }
}
