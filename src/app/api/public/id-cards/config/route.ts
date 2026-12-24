import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("get_nsue_id_card_public_config");

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!data || (data as { error?: string }).error) {
      return NextResponse.json(
        { error: (data as { error?: string })?.error ?? "Configuration unavailable" },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true, config: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not load ID card configuration" },
      { status: 500 }
    );
  }
}
