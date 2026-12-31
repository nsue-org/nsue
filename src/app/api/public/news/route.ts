import { NextRequest, NextResponse } from "next/server";
import { getPublicPosts, getPublicSiteConfig } from "@/lib/public/server-data";
import { DEFAULT_CONTACT_INFO, getTwitterHandle } from "@/lib/public/site-data";

const CACHE_HEADERS = {
  "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
};

export async function GET(req: NextRequest) {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    const siteConfig = await getPublicSiteConfig();
    const contactInfo = siteConfig.navigation.contact_info;
    const twitterHandle = getTwitterHandle(contactInfo);

    const hero = {
      title: "What’s New",
      subtitle: "Latest updates, releases, and improvements about the union.",
      illustration: "/assets/news/0-releases-illustration.png",
      followLabel: `Follow ${twitterHandle}`,
      followUrl:
        contactInfo.twitter_url ||
        DEFAULT_CONTACT_INFO.twitter_url ||
        "https://x.com/nsuegypt",
    };

    if (!url || !key) {
      return NextResponse.json({ hero, releases: [] }, { headers: CACHE_HEADERS });
    }

    const kindParam = req.nextUrl.searchParams.get("kind");
    const kinds: Array<"news" | "blog"> =
      kindParam === "news" || kindParam === "blog" ? [kindParam] : ["news", "blog"];

    const releases = await getPublicPosts(kinds);

    return NextResponse.json({ hero, releases }, { headers: CACHE_HEADERS });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load news" },
      { status: 500 }
    );
  }
}
