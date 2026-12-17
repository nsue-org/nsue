import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "West African Students' Conference 2026 Concerns",
  description:
    "Submit your concerns and suggested solutions to be raised by NSUE at the West African Students' Conference 2026.",
  alternates: { canonical: "/west-african-conference-concerns" },
  openGraph: {
    title: "West African Students' Conference 2026 — Submit Your Concerns",
    description:
      "Share the challenges affecting students at your campus and your recommendations so NSUE can represent your voice at the conference.",
    url: "/west-african-conference-concerns",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "West African Students' Conference 2026 — Submit Your Concerns",
    description:
      "Share the challenges affecting students at your campus and your recommendations so NSUE can represent your voice at the conference.",
  },
};

export default function WestAfricanConferenceConcernsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
