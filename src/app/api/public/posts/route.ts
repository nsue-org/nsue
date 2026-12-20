import { NextRequest, NextResponse } from "next/server";
import { getPublicPosts } from "@/lib/public/server-data";
import { getPostSlug } from "@/lib/public/site-data";

const CACHE_HEADERS = {
  "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
};

export async function GET(req: NextRequest) {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) {
      return NextResponse.json({ posts: [] }, { headers: CACHE_HEADERS });
    }

    const kind = req.nextUrl.searchParams.get("kind");
    const slug = req.nextUrl.searchParams.get("slug");
    const category = req.nextUrl.searchParams.get("category");
    const q = req.nextUrl.searchParams.get("q")?.trim().toLowerCase();

    const kinds =
      kind && ["news", "blog", "event", "help"].includes(kind)
        ? [kind as "news" | "blog" | "event" | "help"]
        : undefined;

    let posts = await getPublicPosts(kinds);

    if (category) {
      posts = posts.filter((p) => p.category === category);
    }

    if (q) {
      posts = posts.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.tagline.toLowerCase().includes(q) ||
          p.body.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
      );
    }

    if (slug) {
      const match = posts.find(
        (p) => getPostSlug(p) === slug || p.id === slug
      );
      if (!match) {
        return NextResponse.json({ error: "Post not found" }, { status: 404 });
      }
      return NextResponse.json({ post: match }, { headers: CACHE_HEADERS });
    }

    return NextResponse.json({ posts }, { headers: CACHE_HEADERS });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load posts" },
      { status: 500 }
    );
  }
}
