import { NextRequest, NextResponse } from "next/server";
import { getCallerExecutiveContext } from "@/lib/workspace/letters-server";

export async function GET(req: NextRequest) {
  try {
    const workspaceId = req.nextUrl.searchParams.get("workspaceId")?.trim() ?? "";
    const search = req.nextUrl.searchParams.get("q")?.trim() ?? "";
    const limitParam = Number(req.nextUrl.searchParams.get("limit") ?? "25");
    const offsetParam = Number(req.nextUrl.searchParams.get("offset") ?? "0");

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

    const limit = Number.isFinite(limitParam)
      ? Math.min(Math.max(Math.trunc(limitParam), 1), 100)
      : 25;
    const offset = Number.isFinite(offsetParam)
      ? Math.max(Math.trunc(offsetParam), 0)
      : 0;

    const { data, error: rpcError } = await supabase.rpc(
      "get_executive_reports",
      {
        p_workspace_id: workspaceId,
        p_search: search,
        p_limit: limit,
        p_offset: offset,
      }
    );

    if (rpcError) {
      return NextResponse.json({ error: rpcError.message }, { status: 500 });
    }

    const rows = Array.isArray(data) ? data : [];
    const total =
      rows.length > 0 && rows[0].total_count != null
        ? Number(rows[0].total_count)
        : 0;

    const canModerate =
      caller.isPresident ||
      caller.isGeneralSecretary ||
      caller.positionTitle === "Vice President";

    return NextResponse.json({
      reports: rows.map((r) => ({
        id: String(r.id),
        pageId: String(r.page_id),
        createdBy: String(r.created_by),
        createdAt: String(r.created_at),
        submissionDate: String(r.submission_date ?? r.created_at),
        title: String(r.title ?? "Untitled Report"),
        isHidden: Boolean(r.is_hidden),
        hiddenAt: r.hidden_at ? String(r.hidden_at) : null,
        authorName: String(r.author_name ?? "Executive Member"),
        authorPosition: String(r.author_position ?? ""),
        authorOffice: String(r.author_office ?? ""),
        fields: (r.fields ?? {}) as Record<string, unknown>,
      })),
      total,
      canModerate,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load reports" },
      { status: 500 }
    );
  }
}
