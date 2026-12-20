import React from "react";
import { PublicShell } from "@/components/public/PublicShell";
import { EventsPageClient } from "@/components/public/EventsPageClient";
import { getPublicPosts } from "@/lib/public/server-data";
import { buildBreadcrumbJsonLd, buildEventListJsonLd } from "@/lib/public/seo";

export const revalidate = 60;

export default async function EventsPage() {
  const events = await getPublicPosts(["event"]);
  const jsonLd = [
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Events", path: "/events" },
    ]),
    buildEventListJsonLd(events),
  ];

  return (
    <PublicShell theme="notion-neue">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <EventsPageClient initialEvents={events} />
    </PublicShell>
  );
}
