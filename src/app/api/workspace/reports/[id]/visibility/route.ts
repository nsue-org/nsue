import { NextRequest, NextResponse } from "next/server";
import { getCallerExecutiveContext } from "@/lib/workspace/letters-server";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const workspaceId = String(body.workspaceId ?? "").trim();
    const isHidden = Boolean(body.isHidden);

    if (!workspaceId || !id) {
      return NextResponse.json(
        { error: "workspaceId and report id are required" },
        { status: 400 }
      );
    }

    const { supabase, caller, error, status } =
      await getCallerExecutiveContext(workspaceId);
    if (!caller) {
      return NextResponse.json({ error }, { status: status ?? 403 });
    }

    const canModerate =
      caller.isPresident ||
      caller.isGeneralSecretary ||
      caller.positionTitle === "Vice President";

    if (!canModerate) {
      return NextResponse.json(
        {
          error:
            "Forbidden: only the Presidency or General Secretary can hide or unhide reports.",
        },
        { status: 403 }
      );
    }

    const { data, error: rpcError } = await supabase.rpc(
      "set_executive_report_hidden",
      {
        p_workspace_id: workspaceId,
        p_record_id: id,
        p_is_hidden: isHidden,
      }
    );

    if (rpcError) {
      return NextResponse.json({ error: rpcError.message }, { status: 500 });
    }

    const updated = Array.isArray(data) ? data[0] : data;
    if (!updated) {
      return NextResponse.json({ error: "Report not found" }, { status: 404 });
    }

    return NextResponse.json({
      report: {
        id: String(updated.id),
        isHidden: Boolean(updated.is_hidden),
        hiddenAt: updated.hidden_at ? String(updated.hidden_at) : null,
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to update report visibility",
      },
      { status: 500 }
    );
  }
}
