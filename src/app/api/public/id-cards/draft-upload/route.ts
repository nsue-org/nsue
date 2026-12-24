import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { resolveIdCardWorkspaceId } from "@/lib/id-cards/auth";

const ALLOWED_SLOTS = new Set(["profile_photo", "eligibility_doc", "payment_proof"]);
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);
const ALLOWED_PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_BYTES = 8 * 1024 * 1024;
const BG_REMOVE_TIMEOUT_MS = 25_000;
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80) || "upload";
}

function toPngFileName(name: string): string {
  const clean = sanitizeFileName(name);
  const base = clean.replace(/\.[^.]+$/, "") || "portrait";
  return `${base}.png`;
}

function sanitizeDraftId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) || crypto.randomUUID();
}

function isValidPng(bytes: Uint8Array): boolean {
  if (bytes.byteLength < PNG_SIGNATURE.length) return false;
  for (let i = 0; i < PNG_SIGNATURE.length; i++) {
    if (bytes[i] !== PNG_SIGNATURE[i]) return false;
  }
  return true;
}

async function removeBackgroundWithCloudflare(
  bytes: Uint8Array,
  contentType: string
): Promise<{ ok: true; pngBytes: Uint8Array } | { ok: false; status: number; error: string; code: string }> {
  const workerUrl = process.env.BG_REMOVER_WORKER_URL?.trim();
  if (!workerUrl) {
    return {
      ok: false,
      status: 503,
      code: "SERVICE_NOT_CONFIGURED",
      error:
        "Background removal is not configured yet. Please contact the administrator.",
    };
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(workerUrl);
  } catch {
    return {
      ok: false,
      status: 503,
      code: "SERVICE_NOT_CONFIGURED",
      error: "Background removal service URL is invalid.",
    };
  }

  const headers: Record<string, string> = {
    "Content-Type": contentType,
  };
  const secret = process.env.BG_REMOVER_SECRET?.trim();
  if (secret) {
    headers.Authorization = `Bearer ${secret}`;
  }

  let res: Response;
  try {
    res = await fetch(parsedUrl.toString(), {
      method: "POST",
      headers,
      body: Buffer.from(bytes),
      signal: AbortSignal.timeout(BG_REMOVE_TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (err) {
    const isTimeout =
      err instanceof Error &&
      (err.name === "TimeoutError" || err.name === "AbortError");
    return {
      ok: false,
      status: isTimeout ? 504 : 502,
      code: isTimeout ? "TIMEOUT" : "NETWORK_ERROR",
      error: isTimeout
        ? "Background removal timed out. Please try again with a smaller photo."
        : "Could not reach the background-removal service. Please try again.",
    };
  }

  if (!res.ok) {
    let errorMsg =
      "Could not remove the photo background. Please try again with a clear portrait.";
    let code = "TRANSFORM_FAILED";
    try {
      const payload = (await res.json()) as { error?: string; code?: string };
      if (payload?.error) errorMsg = payload.error;
      if (payload?.code) code = payload.code;
    } catch {
      // ignore non-JSON error body
    }
    if (res.status === 429 || code === "QUOTA_EXCEEDED") {
      return {
        ok: false,
        status: 429,
        code: "QUOTA_EXCEEDED",
        error:
          "The monthly free background-removal limit (5,000 photos) has been reached. Please try again next month.",
      };
    }
    return {
      ok: false,
      status: res.status >= 400 && res.status < 600 ? res.status : 502,
      code,
      error: errorMsg,
    };
  }

  const outType = (res.headers.get("Content-Type") ?? "")
    .split(";")[0]
    .trim()
    .toLowerCase();
  const outBytes = new Uint8Array(await res.arrayBuffer());

  if (outType !== "image/png" || !isValidPng(outBytes)) {
    return {
      ok: false,
      status: 502,
      code: "INVALID_OUTPUT",
      error:
        "Background removal did not return a valid transparent PNG. Please try another photo.",
    };
  }

  return { ok: true, pngBytes: outBytes };
}

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const slot = String(form.get("slot") ?? "").trim();
    const draftId = sanitizeDraftId(String(form.get("draftId") ?? ""));
    const file = form.get("file");

    if (!ALLOWED_SLOTS.has(slot)) {
      return NextResponse.json({ error: "Invalid upload slot." }, { status: 400 });
    }
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: "File is required." }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: "File must be 8 MB or smaller." }, { status: 400 });
    }
    if (file.type && !ALLOWED_MIME_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Accepted formats: JPG, PNG, WebP, or PDF." },
        { status: 400 }
      );
    }

    const isProfilePhoto = slot === "profile_photo";
    if (isProfilePhoto) {
      const normalizedType = (file.type || "image/jpeg").toLowerCase();
      if (!ALLOWED_PHOTO_TYPES.has(normalizedType)) {
        return NextResponse.json(
          { error: "Profile photo must be an image (JPG, PNG, or WebP)." },
          { status: 400 }
        );
      }
    }

    const supabase = await createSupabaseServerClient();
    const workspaceId = await resolveIdCardWorkspaceId(supabase);
    if (!workspaceId) {
      return NextResponse.json({ error: "Workspace not found." }, { status: 500 });
    }

    const rawBytes = new Uint8Array(await file.arrayBuffer());

    // Automatic background removal for student profile photos via Cloudflare Images
    if (isProfilePhoto) {
      const inputType = (file.type || "image/jpeg").toLowerCase();
      const bgResult = await removeBackgroundWithCloudflare(rawBytes, inputType);
      if (!bgResult.ok) {
        return NextResponse.json(
          { error: bgResult.error, code: bgResult.code },
          { status: bgResult.status }
        );
      }

      const finalFileName = toPngFileName(file.name);
      const storagePath = `${workspaceId}/drafts/${draftId}/${slot}-${crypto.randomUUID()}-${finalFileName}`;

      const { error: uploadErr } = await supabase.storage
        .from("nsue-id-proofs")
        .upload(storagePath, bgResult.pngBytes, {
          contentType: "image/png",
          upsert: false,
        });

      if (uploadErr) {
        return NextResponse.json(
          { error: `Upload failed: ${uploadErr.message}` },
          { status: 400 }
        );
      }

      const previewDataUrl = `data:image/png;base64,${Buffer.from(
        bgResult.pngBytes
      ).toString("base64")}`;

      return NextResponse.json({
        ok: true,
        slot,
        storagePath,
        fileName: finalFileName,
        mimeType: "image/png",
        backgroundRemoved: true,
        previewDataUrl,
      });
    }

    // Existing flow for eligibility_doc and payment_proof (unchanged)
    const safeName = sanitizeFileName(file.name);
    const storagePath = `${workspaceId}/drafts/${draftId}/${slot}-${crypto.randomUUID()}-${safeName}`;

    const { error: uploadErr } = await supabase.storage
      .from("nsue-id-proofs")
      .upload(storagePath, rawBytes, {
        contentType: file.type || "image/jpeg",
        upsert: false,
      });

    if (uploadErr) {
      return NextResponse.json(
        { error: `Upload failed: ${uploadErr.message}` },
        { status: 400 }
      );
    }

    return NextResponse.json({
      ok: true,
      slot,
      storagePath,
      fileName: file.name,
      mimeType: file.type || "image/jpeg",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not upload draft file" },
      { status: 500 }
    );
  }
}
