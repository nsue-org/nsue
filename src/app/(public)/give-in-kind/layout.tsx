import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Give in Kind — Donate Items or Services to NSUE",
  description:
    "Donate clothes, books, food, equipment, or skills/services to support Nigerian students across Egypt through NSUE.",
  keywords: [
    "give in kind NSUE",
    "donate clothes Nigerian students Egypt",
    "donate books Cairo students",
    "volunteer NSUE Egypt",
    "support Nigerian students Egypt",
  ],
  alternates: { canonical: "/give-in-kind" },
  openGraph: {
    title: "Give in Kind | NSUE",
    description:
      "Offer clothes, books, food, equipment, or your skills/services to Nigerian students across Egypt via NSUE.",
    url: "/give-in-kind",
    type: "website",
    images: [{ url: "/assets/website/nsue-logo.png", width: 512, height: 512, alt: "NSUE Logo" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Give in Kind | NSUE",
    description:
      "Offer clothes, books, food, equipment, or your skills/services to Nigerian students across Egypt via NSUE.",
    images: ["/assets/website/nsue-logo.png"],
  },
};

export default function GiveInKindLayout({ children }: { children: React.ReactNode }) {
  return children;
}
