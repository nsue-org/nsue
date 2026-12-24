import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const ref = req.nextUrl.searchParams.get("ref")?.trim() ?? "";
    const email = req.nextUrl.searchParams.get("email")?.trim().toLowerCase() ?? "";

    if (!ref || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Both your Reference Code and application Email are required." },
        { status: 400 }
      );
    }

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("lookup_nsue_id_card_status", {
      p_reference_code: ref,
      p_email: email,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    if (!data) {
      return NextResponse.json(
        { error: "No matching ID card application found for that Reference Code and Email." },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true, application: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not check application status" },
      { status: 500 }
    );
  }
}
