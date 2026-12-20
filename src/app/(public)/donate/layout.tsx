import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Donate to NSUE — Support Nigerian Students in Egypt",
  description:
    "One gift to lift a student. Support Nigerian students across Egypt via direct NSUE InstaPay donations or give in kind (clothes, books, food, and services).",
  keywords: [
    "donate to NSUE",
    "NSUE donation",
    "support Nigerian students in Egypt",
    "Nigerian students union Egypt donate",
    "NSUE InstaPay",
    "student welfare Egypt donation",
    "give in kind NSUE",
  ],
  alternates: { canonical: "/donate" },
  openGraph: {
    title: "Donate to NSUE — One Gift to Lift a Student",
    description:
      "Supporting Nigerian students across Egypt through direct InstaPay donations and in-kind contributions.",
    url: "/donate",
    type: "website",
    images: [{ url: "/assets/website/nsue-logo.png", width: 512, height: 512, alt: "NSUE Logo" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Donate to NSUE — One Gift to Lift a Student",
    description:
      "Supporting Nigerian students across Egypt through direct InstaPay donations and in-kind contributions.",
    images: ["/assets/website/nsue-logo.png"],
  },
};

export default function DonateLayout({ children }: { children: React.ReactNode }) {
  return children;
}
