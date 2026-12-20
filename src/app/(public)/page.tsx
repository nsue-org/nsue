import type { Metadata } from "next";
import React from "react";
import { PublicShell } from "@/components/public/PublicShell";
import { HomepageSections } from "@/components/public/HomepageSections";

export const revalidate = 60;

export const metadata: Metadata = {
  title: {
    absolute: "NSUE — Nigerian Students' Union in Egypt",
  },
  description:
    "A helping hand for every Nigerian student in Egypt. Access NSUE welfare support, academic guidance, campus chapters, student events, and union updates.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "NSUE — Nigerian Students' Union in Egypt",
    description:
      "NSUE turns our shared strength into the support every Nigerian student in Egypt truly needs — welfare, academics, chapters, and community.",
    url: "/",
    type: "website",
  },
};

export default function HomePage() {
  return (
    <PublicShell theme="notion-neue">
      <HomepageSections />
    </PublicShell>
  );
}
