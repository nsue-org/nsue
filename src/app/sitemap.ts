import type { MetadataRoute } from "next";
import { getPublicPosts } from "@/lib/public/server-data";
import { getPostSlug } from "@/lib/public/site-data";
import { SITE_URL } from "@/lib/public/site-url";
import { DOC_ARTICLES } from "@/data/help-docs";

export const revalidate = 300;

function isPublicRoute(route: string): boolean {
  return (
    route === "/" ||
    (route.startsWith("/") &&
      !route.startsWith("/workspace") &&
      !route.startsWith("/api") &&
      !route.startsWith("/login"))
  );
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticDocRoutes = DOC_ARTICLES.filter((a) => a.slug !== "overview").map(
    (a) => `/help/${a.slug}`
  );
  const staticRoutes = [
    "",
    "/news",
    "/blog",
    "/events",
    "/help",
    ...staticDocRoutes,
    "/contact",
    "/donate",
    "/give-in-kind",
    "/id-card",
    "/directory",
    "/freelance",
    "/sports-tryouts",
    "/pricing",
    "/product/dev",
    "/sitemap",
  ];

  const entries: MetadataRoute.Sitemap = staticRoutes.map((route) => ({
    url: `${SITE_URL}${route}`,
    lastModified: new Date(),
    changeFrequency: route === "" || route === "/news" || route === "/events" ? "daily" : "weekly",
    priority: route === "" ? 1.0 : route === "/news" || route === "/events" || route === "/help" ? 0.9 : 0.8,
  }));

  try {
    const posts = await getPublicPosts(["news", "blog", "event", "help"]);
    for (const row of posts) {
      const slug = getPostSlug(row);
      const prefix =
        row.kind === "news"
          ? "/news"
          : row.kind === "blog"
            ? "/blog"
            : row.kind === "event"
              ? "/events"
              : row.kind === "help"
                ? "/help"
                : null;
      if (!prefix) continue;
      const route = `${prefix}/${slug}`;
      if (isPublicRoute(route) && !entries.some((entry) => entry.url === `${SITE_URL}${route}`)) {
        entries.push({
          url: `${SITE_URL}${route}`,
          lastModified: new Date(row.updated_at || row.published_at),
          changeFrequency: row.kind === "event" ? "daily" : "weekly",
          priority: row.kind === "event" ? 0.85 : 0.7,
        });
      }
    }
  } catch {
    // Ignore DB errors during static build
  }

  return entries;
}
