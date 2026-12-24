interface ImageTransformer {
  transform(options: { segment?: "foreground" }): ImageTransformer;
  output(options: { format: "image/png" | "image/webp" | "image/avif" }): Promise<{
    response(): Response;
  }>;
}

interface ImagesBinding {
  input(stream: ReadableStream<Uint8Array>): ImageTransformer;
}

export interface Env {
  IMAGES: ImagesBinding;
  /** Optional shared secret to prevent unauthorized callers from consuming the 5,000/mo free quota. */
  BG_REMOVER_SECRET?: string;
  /** Optional comma-separated list of allowed Supabase Storage origin hostnames for JSON imageUrl mode. */
  ALLOWED_IMAGE_ORIGINS?: string;
}

const ALLOWED_INPUT_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const MAX_INPUT_BYTES = 8 * 1024 * 1024;
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function json(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function logEvent(
  level: "info" | "warn" | "error",
  event: string,
  meta: Record<string, unknown> = {}
) {
  const payload = JSON.stringify({ level, event, ...meta });
  if (level === "error") console.error(payload);
  else if (level === "warn") console.warn(payload);
  else console.log(payload);
}

function isValidPng(bytes: Uint8Array): boolean {
  if (bytes.byteLength < PNG_SIGNATURE.length) return false;
  for (let i = 0; i < PNG_SIGNATURE.length; i++) {
    if (bytes[i] !== PNG_SIGNATURE[i]) return false;
  }
  return true;
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return mismatch === 0;
}

function getAllowedOrigins(env: Env): Set<string> {
  const raw = env.ALLOWED_IMAGE_ORIGINS?.trim();
  if (!raw) return new Set();
  return new Set(
    raw
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
}

function isQuotaExceededError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return (
    msg.includes("9422") ||
    /quota|limit exceeded|too many|rate limit/i.test(msg)
  );
}

async function bytesToStream(bytes: Uint8Array): Promise<ReadableStream<Uint8Array>> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(bytes);
      controller.close();
    },
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === "GET" && (url.pathname === "/health" || url.pathname === "/")) {
      return json({ ok: true, service: "nsue-id-bg-remover" });
    }

    if (request.method !== "POST" || (url.pathname !== "/" && url.pathname !== "/remove-bg")) {
      return json({ error: "Not found", code: "NOT_FOUND" }, 404);
    }

    // Fail-closed shared secret check when configured
    const configuredSecret = env.BG_REMOVER_SECRET?.trim();
    if (configuredSecret) {
      const auth = request.headers.get("Authorization") ?? "";
      const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
      if (!token || !timingSafeEqual(token, configuredSecret)) {
        logEvent("warn", "unauthorized_request", { path: url.pathname });
        return json({ error: "Unauthorized", code: "UNAUTHORIZED" }, 401);
      }
    }

    const contentType = (request.headers.get("Content-Type") ?? "")
      .split(";")[0]
      .trim()
      .toLowerCase();

    let inputBytes: Uint8Array;
    let sourceType = contentType;

    try {
      if (contentType === "application/json") {
        // Optional URL mode: strictly limited to configured Supabase Storage origins
        const body = (await request.json()) as { imageUrl?: unknown };
        const rawUrl = typeof body?.imageUrl === "string" ? body.imageUrl.trim() : "";
        if (!rawUrl) {
          return json({ error: "imageUrl is required.", code: "INVALID_INPUT" }, 400);
        }

        let parsed: URL;
        try {
          parsed = new URL(rawUrl);
        } catch {
          return json({ error: "Invalid imageUrl.", code: "INVALID_URL" }, 400);
        }

        const allowedOrigins = getAllowedOrigins(env);
        if (
          parsed.protocol !== "https:" ||
          !allowedOrigins.has(parsed.origin.toLowerCase()) ||
          !parsed.pathname.includes("/storage/v1/object/")
        ) {
          logEvent("warn", "blocked_untrusted_origin", { origin: parsed.origin });
          return json(
            { error: "Source URL must be a trusted Supabase Storage URL.", code: "UNTRUSTED_ORIGIN" },
            403
          );
        }

        const imgRes = await fetch(parsed.toString(), {
          signal: AbortSignal.timeout(15_000),
        });
        if (!imgRes.ok) {
          return json(
            { error: `Could not fetch source image (HTTP ${imgRes.status}).`, code: "FETCH_FAILED" },
            502
          );
        }

        sourceType = (imgRes.headers.get("Content-Type") ?? "")
          .split(";")[0]
          .trim()
          .toLowerCase();
        if (!ALLOWED_INPUT_TYPES.has(sourceType)) {
          return json(
            { error: "Source image must be JPG, PNG, or WebP.", code: "INVALID_FILE_TYPE" },
            400
          );
        }

        const buf = await imgRes.arrayBuffer();
        if (buf.byteLength === 0 || buf.byteLength > MAX_INPUT_BYTES) {
          return json(
            { error: "Source image must be between 1 byte and 8 MB.", code: "INVALID_FILE_SIZE" },
            400
          );
        }
        inputBytes = new Uint8Array(buf);
      } else if (ALLOWED_INPUT_TYPES.has(contentType)) {
        // Recommended binary mode: keeps private Supabase draft images completely private
        const buf = await request.arrayBuffer();
        if (buf.byteLength === 0 || buf.byteLength > MAX_INPUT_BYTES) {
          return json(
            { error: "Image must be between 1 byte and 8 MB.", code: "INVALID_FILE_SIZE" },
            400
          );
        }
        inputBytes = new Uint8Array(buf);
      } else {
        return json(
          { error: "Unsupported Content-Type. Send image/jpeg, image/png, image/webp, or JSON.", code: "INVALID_FILE_TYPE" },
          415
        );
      }
    } catch (err) {
      logEvent("error", "input_read_failed", {
        message: err instanceof Error ? err.message : String(err),
      });
      return json({ error: "Failed to read input image.", code: "INVALID_INPUT" }, 400);
    }

    const startedAt = Date.now();
    try {
      const stream = await bytesToStream(inputBytes);
      const result = await env.IMAGES
        .input(stream)
        .transform({ segment: "foreground" })
        .output({ format: "image/png" });

      const outRes = result.response();
      if (!outRes.ok) {
        const errText = await outRes.text().catch(() => "");
        if (outRes.status === 429 || errText.includes("9422")) {
          logEvent("warn", "cf_images_quota_exceeded", { status: outRes.status });
          return json(
            {
              error: "Monthly free background-removal limit (5,000 transformations) has been reached. Please try again next month.",
              code: "QUOTA_EXCEEDED",
            },
            429
          );
        }
        logEvent("error", "cf_images_transform_error", {
          status: outRes.status,
          detail: errText.slice(0, 300),
        });
        return json(
          {
            error: "Cloudflare background removal failed. Please try again with a clear portrait photo.",
            code: "TRANSFORM_FAILED",
          },
          502
        );
      }

      const outBytes = new Uint8Array(await outRes.arrayBuffer());
      if (!isValidPng(outBytes)) {
        logEvent("error", "invalid_png_output", { size: outBytes.byteLength });
        return json(
          { error: "Processed output was not a valid transparent PNG.", code: "INVALID_OUTPUT" },
          502
        );
      }

      logEvent("info", "bg_removed", {
        sourceType,
        inputBytes: inputBytes.byteLength,
        outputBytes: outBytes.byteLength,
        durationMs: Date.now() - startedAt,
      });

      return new Response(outBytes, {
        status: 200,
        headers: {
          "Content-Type": "image/png",
          "Cache-Control": "no-store",
          "X-Background-Removed": "true",
        },
      });
    } catch (err) {
      if (isQuotaExceededError(err)) {
        logEvent("warn", "cf_images_quota_exceeded_exception", {
          message: err instanceof Error ? err.message : String(err),
        });
        return json(
          {
            error: "Monthly free background-removal limit (5,000 transformations) has been reached. Please try again next month.",
            code: "QUOTA_EXCEEDED",
          },
          429
        );
      }

      logEvent("error", "cf_images_exception", {
        message: err instanceof Error ? err.message : String(err),
        durationMs: Date.now() - startedAt,
      });
      return json(
        {
          error: "Could not remove image background right now. Please try again.",
          code: "TRANSFORM_FAILED",
        },
        502
      );
    }
  },
};
