import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import React from "react";
import { ArrowLeft, Calendar, MapPin, Tag } from "lucide-react";
import { PublicShell } from "@/components/public/PublicShell";
import { EventDetailActions } from "@/components/public/EventDetailClient";
import { getPublicPostBySlug, getPublicPosts, getPublicSiteConfig } from "@/lib/public/server-data";
import { getPostSlug, getTwitterHandle } from "@/lib/public/site-data";
import {
  buildBreadcrumbJsonLd,
  buildEventJsonLd,
  getSafeEventCtaUrl,
} from "@/lib/public/seo";
import { absoluteUrl } from "@/lib/public/site-url";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const [event, siteConfig] = await Promise.all([
    getPublicPostBySlug(slug, "event"),
    getPublicSiteConfig(),
  ]);
  const twitterHandle = getTwitterHandle(siteConfig.navigation.contact_info);
  if (!event) {
    return {
      title: "Event Not Found",
      description: "Explore upcoming events hosted by the Nigerian Students' Union in Egypt (NSUE).",
      alternates: { canonical: `/events/${slug}` },
    };
  }

  const title = event.seo_title || event.title;
  const description =
    event.seo_description ||
    [event.tagline, event.body].filter(Boolean).join(" — ").slice(0, 160) ||
    `${event.title} hosted by the Nigerian Students' Union in Egypt (NSUE).`;
  const image = event.seo_image_url || event.image_url || "/assets/website/nsue-logo.png";

  return {
    title,
    description,
    alternates: { canonical: `/events/${slug}` },
    openGraph: {
      type: "website",
      title: `${title} | NSUE`,
      description,
      url: absoluteUrl(`/events/${slug}`),
      images: [{ url: image, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      site: twitterHandle,
      creator: twitterHandle,
      title: `${title} | NSUE`,
      description,
      images: [image],
    },
  };
}

export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const event = await getPublicPostBySlug(slug, "event");
  if (!event) notFound();

  const allEvents = await getPublicPosts(["event"]);
  const relatedEvents = allEvents.filter((e) => e.id !== event.id).slice(0, 3);
  const canonicalSlug = getPostSlug(event);
  const ctaLabel = event.cta_label?.trim() || "Register";
  const ctaUrl = getSafeEventCtaUrl(event);
  const imgSrc = event.image_url || "/assets/events/nsue-orientation.svg";

  const jsonLd = [
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Events", path: "/events" },
      { name: event.title, path: `/events/${canonicalSlug}` },
    ]),
    buildEventJsonLd(event),
  ];

  return (
    <PublicShell theme="notion-neue">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <article className="mx-auto max-w-[860px] px-5 pt-10 pb-20">
        <Link
          href="/events"
          className="inline-flex items-center gap-1.5 text-[14px] text-[#006b3f] hover:underline no-underline mb-6"
        >
          <ArrowLeft size={16} />
          All NSUE Events
        </Link>

        <header className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-[13px] text-[var(--ds-text-muted)]">
            {event.category ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#e6f4ee] px-3 py-1 text-[#006b3f] font-medium">
                <Tag size={12} />
                {event.category}
              </span>
            ) : null}
            {event.event_date ? (
              <span className="inline-flex items-center gap-1.5">
                <Calendar size={14} />
                {event.event_date}
              </span>
            ) : null}
            {event.location ? (
              <span className="inline-flex items-center gap-1.5">
                <MapPin size={14} />
                {event.location}
              </span>
            ) : null}
          </div>

          <h1
            className="text-[32px] md:text-[48px] leading-[1.08] font-semibold tracking-[-0.02em] text-[#111827]"
            style={{ fontFamily: "var(--ds-font-display)" }}
          >
            {event.title}
          </h1>

          {event.tagline ? (
            <p className="text-[18px] leading-[1.55] text-[#4b5563]">
              {event.tagline}
            </p>
          ) : null}

          <div className="pt-2">
            <EventDetailActions event={event} ctaLabel={ctaLabel} ctaUrl={ctaUrl} />
          </div>
        </header>

        <div className="mt-8 overflow-hidden rounded-[18px] border border-black/10 bg-[#f9fafb]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imgSrc}
            alt={event.title}
            className="w-full h-auto max-h-[520px] object-cover"
          />
        </div>

        {event.body ? (
          <div className="mt-8 space-y-4 text-[16px] leading-[1.7] text-[#1f2937] whitespace-pre-line">
            {event.body}
          </div>
        ) : null}

        <div className="mt-10 rounded-[16px] border border-black/10 bg-[#f9fafb] p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[14px] font-semibold text-[#111827]">
              Hosted by Nigerian Students&apos; Union in Egypt (NSUE)
            </p>
            <p className="text-[13px] text-[#4b5563]">
              {[event.event_date, event.location].filter(Boolean).join(" · ") ||
                "Open to students across Egypt"}
            </p>
          </div>
          <EventDetailActions event={event} ctaLabel={ctaLabel} ctaUrl={ctaUrl} />
        </div>

        {relatedEvents.length > 0 ? (
          <section className="mt-14 pt-10 border-t border-black/10">
            <h2 className="text-[20px] font-semibold text-[#111827] mb-5">
              More NSUE Events
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              {relatedEvents.map((rel) => {
                const relSlug = getPostSlug(rel);
                return (
                  <Link
                    key={rel.id}
                    href={`/events/${relSlug}`}
                    className="group block rounded-[14px] border border-black/10 overflow-hidden no-underline bg-white hover:border-[#008751]/40 transition-colors"
                  >
                    <div className="aspect-[16/9] bg-[#f3f4f6] overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={rel.image_url || "/assets/events/nsue-orientation.svg"}
                        alt={rel.title}
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
                      />
                    </div>
                    <div className="p-3.5">
                      <p className="text-[12px] text-[#006b3f] font-medium mb-1">
                        {rel.event_date || "Upcoming Event"}
                      </p>
                      <h3 className="text-[14px] font-semibold text-[#111827] leading-snug line-clamp-2">
                        {rel.title}
                      </h3>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        ) : null}
      </article>
    </PublicShell>
  );
}
