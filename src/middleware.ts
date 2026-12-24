import { NextRequest, NextResponse } from "next/server";

const FORMS_HOSTS = new Set(["forms.nsue.org", "form.nsue.org"]);
const IDCARD_HOSTS = new Set(["idcard.nsue.org", "idcards.nsue.org"]);

/**
 * 1. Redirects percent-encoded dynamic segment brackets (%5B / %5D) in
 *    /_next/static/ asset URLs to literal brackets ([ / ]) so Cloudflare
 *    Workers Static Assets can serve the chunk directly.
 * 2. Routes forms.nsue.org / form.nsue.org cleanly into /workspace/forms.
 * 3. Routes idcard.nsue.org / idcards.nsue.org cleanly into /idcard on the
 *    exact same Cloudflare Workers deployment.
 */
export function middleware(request: NextRequest) {
  const url = new URL(request.url);
  if (
    url.pathname.startsWith("/_next/static/") &&
    (url.pathname.includes("%5B") || url.pathname.includes("%5D"))
  ) {
    url.pathname = url.pathname.replace(/%5B/gi, "[").replace(/%5D/gi, "]");
    return NextResponse.redirect(url, 308);
  }

  const host = (request.headers.get("host") ?? "").split(":")[0].toLowerCase();
  const lowerPath = url.pathname.toLowerCase();

  // Security decoy: master ID card SVGs are private; return a useless decoy SVG
  // to any direct request or external downloader targeting /Idcard/* or template URLs.
  if (lowerPath.startsWith("/idcard/") && lowerPath.endsWith(".svg")) {
    const decoySvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1011" height="638" viewBox="0 0 1011 638">
  <rect width="1011" height="638" rx="38" fill="#18181b"/>
  <text x="505.5" y="295" text-anchor="middle" fill="#ef4444" font-family="Arial,sans-serif" font-size="48" font-weight="800" letter-spacing="4">SAMPLE — NOT FOR PRINT</text>
  <text x="505.5" y="355" text-anchor="middle" fill="#a1a1aa" font-family="Arial,sans-serif" font-size="22">NSUE CONFIDENTIAL • UNAUTHORIZED DOWNLOAD BLOCKED</text>
</svg>`;
    return new NextResponse(decoySvg, {
      status: 200,
      headers: {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  const isBypassedAsset =
    url.pathname.startsWith("/_next/") ||
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/assets/") ||
    url.pathname.startsWith("/fonts/") ||
    url.pathname.startsWith("/Union") ||
    url.pathname.startsWith("/favicon") ||
    url.pathname.startsWith("/icon") ||
    url.pathname.startsWith("/apple-icon") ||
    url.pathname.startsWith("/manifest");

  if (
    FORMS_HOSTS.has(host) &&
    !isBypassedAsset &&
    !url.pathname.startsWith("/workspace/")
  ) {
    const rewriteUrl = request.nextUrl.clone();
    rewriteUrl.pathname =
      url.pathname === "/" ? "/workspace/forms" : `/workspace/forms${url.pathname}`;
    return NextResponse.rewrite(rewriteUrl);
  }

  if (
    IDCARD_HOSTS.has(host) &&
    !isBypassedAsset &&
    !url.pathname.startsWith("/idcard")
  ) {
    const rewriteUrl = request.nextUrl.clone();
    rewriteUrl.pathname =
      url.pathname === "/" ? "/idcard" : `/idcard${url.pathname}`;
    return NextResponse.rewrite(rewriteUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/image).*)"],
};
