import { NextRequest, NextResponse } from "next/server";

/**
 * Redirects percent-encoded dynamic segment brackets (%5B / %5D) in
 * /_next/static/ asset URLs to literal brackets ([ / ]) so Cloudflare
 * Workers Static Assets can serve the chunk directly instead of falling
 * through to the SSR worker.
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
  return NextResponse.next();
}

export const config = {
  matcher: ["/_next/static/:path*"],
};
