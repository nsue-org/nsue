import React from "react";
import { PublicShell } from "@/components/public/PublicShell";
import { DonatePageClient } from "@/components/public/DonatePageClient";
import { DONATE_FAQS } from "@/lib/public/donate-faqs";
import { buildBreadcrumbJsonLd } from "@/lib/public/seo";
import { SITE_URL, absoluteUrl } from "@/lib/public/site-url";

export const revalidate = 300;

export default function DonatePage() {
  const jsonLd = [
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Donate", path: "/donate" },
    ]),
    {
      "@context": "https://schema.org",
      "@type": "DonateAction",
      name: "Donate to NSUE — Nigerian Students' Union in Egypt",
      description:
        "Support Nigerian students across Egypt with direct InstaPay donations or in-kind gifts through NSUE.",
      recipient: {
        "@type": "Organization",
        "@id": `${SITE_URL}/#organization`,
        name: "Nigerian Students' Union in Egypt (NSUE)",
        url: SITE_URL,
      },
      target: {
        "@type": "EntryPoint",
        urlTemplate: absoluteUrl("/donate"),
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: DONATE_FAQS.map((item) => ({
        "@type": "Question",
        name: item.q,
        acceptedAnswer: {
          "@type": "Answer",
          text: item.a,
        },
      })),
    },
  ];

  return (
    <PublicShell theme="notion-neue" minimalFooter>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <DonatePageClient />
    </PublicShell>
  );
}
