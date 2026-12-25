import { NextRequest, NextResponse } from "next/server";
import { getIdCardCallerContext } from "@/lib/id-cards/auth";

export const dynamic = "force-dynamic";

function slugify(val: string): string {
  return (
    val
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 48) || `item-${Date.now()}`
  );
}

export async function GET(req: NextRequest) {
  try {
    const workspaceId = req.nextUrl.searchParams.get("workspaceId")?.trim() || null;
    const { supabase, caller, error, status } = await getIdCardCallerContext(workspaceId);
    if (!caller) {
      return NextResponse.json({ error }, { status: status ?? 403 });
    }
    if (!caller.isAdmin) {
      return NextResponse.json(
        { error: "Only the General Secretary / Admin can manage merch & settings." },
        { status: 403 }
      );
    }

    const [{ data: settings }, { data: merch }] = await Promise.all([
      supabase
        .from("id_card_settings")
        .select("*")
        .eq("workspace_id", caller.workspaceId)
        .maybeSingle(),
      supabase
        .from("id_card_merch_catalog")
        .select("*")
        .eq("workspace_id", caller.workspaceId)
        .order("category", { ascending: true })
        .order("sort_order", { ascending: true }),
    ]);

    return NextResponse.json({
      ok: true,
      settings: settings ?? {
        currency: "EGP",
        normal_card_fee: 100,
        honorary_card_fee: 200,
        instapay_handle: "nsue@instapay",
        instapay_account_name: "Nigerian Students' Union in Egypt",
        instapay_phone: "",
        instapay_note: "",
        pin_bundle_enabled: true,
        pin_bundle_price: null,
        applications_open: true,
      },
      merch: merch ?? [],
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load merch & settings" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const workspaceId = String(body.workspaceId ?? "").trim() || null;
    const { supabase, caller, error, status } = await getIdCardCallerContext(workspaceId);
    if (!caller) {
      return NextResponse.json({ error }, { status: status ?? 403 });
    }
    if (!caller.isAdmin) {
      return NextResponse.json({ error: "Admin access required." }, { status: 403 });
    }

    if (body.kind === "settings") {
      const s = body.settings ?? {};
      const { data, error: upsErr } = await supabase
        .from("id_card_settings")
        .upsert(
          {
            workspace_id: caller.workspaceId,
            currency: String(s.currency ?? "EGP").trim().toUpperCase() || "EGP",
            normal_card_fee: Math.max(0, Number(s.normal_card_fee ?? 100)),
            honorary_card_fee: Math.max(0, Number(s.honorary_card_fee ?? 200)),
            instapay_handle: String(s.instapay_handle ?? "").trim(),
            instapay_account_name: String(s.instapay_account_name ?? "").trim(),
            instapay_phone: String(s.instapay_phone ?? "").trim(),
            instapay_note: String(s.instapay_note ?? "").trim(),
            pin_bundle_enabled: Boolean(s.pin_bundle_enabled),
            pin_bundle_price:
              s.pin_bundle_price === "" || s.pin_bundle_price === null || s.pin_bundle_price === undefined
                ? null
                : Math.max(0, Number(s.pin_bundle_price)),
            applications_open: s.applications_open !== false,
            updated_by: caller.userId,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "workspace_id" }
        )
        .select("*")
        .single();

      if (upsErr) {
        return NextResponse.json({ error: upsErr.message }, { status: 400 });
      }
      return NextResponse.json({ ok: true, settings: data });
    }

    // Update a single merch catalog item
    const itemId = String(body.id ?? "").trim();
    if (!itemId) {
      return NextResponse.json({ error: "Merch item id is required." }, { status: 400 });
    }
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (body.name !== undefined) patch.name = String(body.name).trim();
    if (body.variant_label !== undefined) patch.variant_label = String(body.variant_label).trim();
    if (body.description !== undefined) patch.description = String(body.description).trim();
    if (body.price !== undefined) patch.price = Math.max(0, Number(body.price));
    if (body.is_active !== undefined) patch.is_active = Boolean(body.is_active);
    if (body.badge !== undefined) patch.badge = String(body.badge).trim() || null;
    if (Array.isArray(body.available_sizes)) patch.available_sizes = body.available_sizes;
    if (body.stock_qty !== undefined) {
      patch.stock_qty =
        body.stock_qty === "" || body.stock_qty === null ? null : Math.max(0, Number(body.stock_qty));
    }

    const { data, error: updErr } = await supabase
      .from("id_card_merch_catalog")
      .update(patch)
      .eq("id", itemId)
      .eq("workspace_id", caller.workspaceId)
      .select("*")
      .single();

    if (updErr) {
      return NextResponse.json({ error: updErr.message }, { status: 400 });
    }
    return NextResponse.json({ ok: true, item: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Update failed" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const workspaceId = String(form.get("workspaceId") ?? "").trim() || null;
    const { supabase, caller, error, status } = await getIdCardCallerContext(workspaceId);
    if (!caller) {
      return NextResponse.json({ error }, { status: status ?? 403 });
    }
    if (!caller.isAdmin) {
      return NextResponse.json({ error: "Admin access required." }, { status: 403 });
    }

    const category = String(form.get("category") ?? "tshirt").trim();
    const name = String(form.get("name") ?? "").trim();
    const variantLabel = String(form.get("variantLabel") ?? "").trim();
    const description = String(form.get("description") ?? "").trim();
    const price = Math.max(0, Number(form.get("price") ?? 0));
    const badge = String(form.get("badge") ?? "").trim() || null;
    const sizesRaw = String(form.get("sizes") ?? "").trim();
    const availableSizes = sizesRaw
      ? sizesRaw
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      : category === "tshirt"
      ? ["S", "M", "L", "XL", "XXL"]
      : [];

    const imageFile = form.get("imageFile");
    if (!name) {
      return NextResponse.json({ error: "Item name is required." }, { status: 400 });
    }
    if (!(imageFile instanceof File) || imageFile.size === 0) {
      return NextResponse.json({ error: "Please upload a mockup image." }, { status: 400 });
    }

    const ext = imageFile.name.split(".").pop()?.replace(/[^a-zA-Z0-9]/g, "") || "png";
    const storagePath = `${caller.workspaceId}/${category}-${crypto.randomUUID()}.${ext}`;
    const bytes = new Uint8Array(await imageFile.arrayBuffer());
    const { error: uploadErr } = await supabase.storage
      .from("nsue-merch-media")
      .upload(storagePath, bytes, {
        contentType: imageFile.type || "image/png",
        upsert: false,
      });

    if (uploadErr) {
      return NextResponse.json({ error: uploadErr.message }, { status: 400 });
    }

    const { data: pub } = supabase.storage
      .from("nsue-merch-media")
      .getPublicUrl(storagePath);

    const slug = `${category}-${slugify(variantLabel || name)}-${Math.random()
      .toString(36)
      .slice(2, 6)}`;

    const { data, error: insErr } = await supabase
      .from("id_card_merch_catalog")
      .insert({
        workspace_id: caller.workspaceId,
        category,
        slug,
        name,
        variant_label: variantLabel,
        description,
        price,
        available_sizes: availableSizes,
        image_url: pub.publicUrl,
        badge,
        sort_order: 10,
        is_active: true,
      })
      .select("*")
      .single();

    if (insErr) {
      return NextResponse.json({ error: insErr.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true, item: data }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not add merch item" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get("id")?.trim() ?? "";
    const workspaceId = req.nextUrl.searchParams.get("workspaceId")?.trim() || null;
    const { supabase, caller, error, status } = await getIdCardCallerContext(workspaceId);
    if (!caller) {
      return NextResponse.json({ error }, { status: status ?? 403 });
    }
    if (!caller.isAdmin) {
      return NextResponse.json({ error: "Admin access required." }, { status: 403 });
    }
    if (!id) {
      return NextResponse.json({ error: "Item id is required." }, { status: 400 });
    }

    const { error: delErr } = await supabase
      .from("id_card_merch_catalog")
      .delete()
      .eq("id", id)
      .eq("workspace_id", caller.workspaceId);

    if (delErr) {
      return NextResponse.json({ error: delErr.message }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not delete item" },
      { status: 500 }
    );
  }
}
