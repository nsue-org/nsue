import { getPostSlug, type PublicPostRecord } from "@/lib/public/site-data";
import { SITE_URL, absoluteUrl } from "@/lib/public/site-url";

function parseIsoEventDate(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const parsed = Date.parse(trimmed);
  if (!Number.isNaN(parsed)) {
    return new Date(parsed).toISOString();
  }
  return undefined;
}

export function getSafeEventCtaUrl(ev: PublicPostRecord): string | null {
  const raw = (ev.cta_url || ev.external_url || "").trim();
  if (!raw) return null;
  if (/^(javascript|data|vbscript):/i.test(raw)) return null;
  if (raw.startsWith("/") || /^(https?:\/\/|mailto:)/i.test(raw)) return raw;
  return `https://${raw}`;
}

export function buildBreadcrumbJsonLd(
  items: Array<{ name: string; path: string }>
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function buildEventJsonLd(ev: PublicPostRecord) {
  const slug = getPostSlug(ev);
  const pageUrl = absoluteUrl(`/events/${slug}`);
  const ctaUrl = getSafeEventCtaUrl(ev);
  const resolvedOfferUrl = ctaUrl
    ? ctaUrl.startsWith("/")
      ? absoluteUrl(ctaUrl)
      : ctaUrl
    : pageUrl;

  const description =
    ev.seo_description ||
    [ev.tagline, ev.body].filter(Boolean).join(" — ").slice(0, 300) ||
    `${ev.title} hosted by the Nigerian Students' Union in Egypt (NSUE).`;

  const image = ev.seo_image_url || ev.image_url || "/assets/website/nsue-logo.png";
  const imageUrl = image.startsWith("http") ? image : absoluteUrl(image);
  const startDate = parseIsoEventDate(ev.event_date) || ev.published_at;

  return {
    "@context": "https://schema.org",
    "@type": "Event",
    name: ev.seo_title || ev.title,
    description,
    url: pageUrl,
    startDate,
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: ev.location?.toLowerCase().includes("online")
      ? "https://schema.org/OnlineEventAttendanceMode"
      : "https://schema.org/OfflineEventAttendanceMode",
    location: {
      "@type": "Place",
      name: ev.location || "Egypt",
      address: {
        "@type": "PostalAddress",
        addressLocality: ev.location || "Cairo",
        addressCountry: "EG",
      },
    },
    image: [imageUrl],
    organizer: {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: "Nigerian Students' Union in Egypt (NSUE)",
      url: SITE_URL,
    },
    offers: {
      "@type": "Offer",
      url: resolvedOfferUrl,
      price: "0",
      priceCurrency: "EGP",
      availability: "https://schema.org/InStock",
    },
  };
}

export function buildEventListJsonLd(events: PublicPostRecord[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "NSUE Events & Student Gatherings",
    url: absoluteUrl("/events"),
    numberOfItems: events.length,
    itemListElement: events.slice(0, 20).map((ev, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      item: buildEventJsonLd(ev),
    })),
  };
}

export function buildArticleJsonLd(
  post: PublicPostRecord,
  kind: "news" | "blog"
) {
  const slug = getPostSlug(post);
  const pageUrl = absoluteUrl(`/${kind}/${slug}`);
  const image = post.seo_image_url || post.image_url || "/assets/website/nsue-logo.png";
  const imageUrl = image.startsWith("http") ? image : absoluteUrl(image);

  return {
    "@context": "https://schema.org",
    "@type": kind === "news" ? "NewsArticle" : "BlogPosting",
    headline: post.seo_title || post.title,
    description:
      post.seo_description || post.tagline || post.body.slice(0, 160),
    image: [imageUrl],
    datePublished: post.published_at,
    dateModified: post.updated_at || post.published_at,
    mainEntityOfPage: pageUrl,
    author: {
      "@type": "Organization",
      name: post.author_name || "NSUE Secretariat",
      url: SITE_URL,
    },
    publisher: {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: "Nigerian Students' Union in Egypt (NSUE)",
      logo: {
        "@type": "ImageObject",
        url: absoluteUrl("/assets/website/nsue-logo.png"),
        width: 512,
        height: 512,
      },
    },
  };
}
