import React from "react";
import Link from "next/link";
import { ArrowLeft, BookOpen, HeartHandshake, Package, Shirt, Utensils, Wrench } from "lucide-react";
import { PublicShell } from "@/components/public/PublicShell";
import { GiveInKindForm } from "@/components/public/GiveInKindClient";
import { buildBreadcrumbJsonLd } from "@/lib/public/seo";

const EXAMPLES = [
  { icon: Shirt, title: "Clothes & Essentials", desc: "Winter jackets, everyday wear, shoes, and bedding." },
  { icon: BookOpen, title: "Books & Study Materials", desc: "Textbooks, notebooks, laptops, and learning resources." },
  { icon: Utensils, title: "Food & Welfare Supplies", desc: "Groceries, meal packs, and emergency student supplies." },
  { icon: Wrench, title: "Services & Skills", desc: "Tutoring, mentorship, design, legal, or medical support." },
  { icon: Package, title: "Equipment & Electronics", desc: "Phones, tablets, chargers, or office items for students." },
  { icon: HeartHandshake, title: "Housing & Onboarding", desc: "Temporary hosting, airport pickups, or orientation help." },
];

export default function GiveInKindPage() {
  const jsonLd = [
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Donate", path: "/donate" },
      { name: "Give in Kind", path: "/give-in-kind" },
    ]),
  ];

  return (
    <PublicShell theme="notion-neue" minimalFooter>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div
        className="mx-auto max-w-[1120px] px-5 pt-10 md:pt-16 pb-20"
        style={{ fontFamily: "var(--ds-font-display)" }}
      >
        <Link
          href="/donate"
          className="inline-flex items-center gap-1.5 text-[14px] text-[#006b3f] hover:underline no-underline mb-6"
        >
          <ArrowLeft size={16} />
          Back to Donate
        </Link>

        <header className="max-w-[760px]">
          <h1 className="m-0 text-[38px] md:text-[64px] leading-[1.05] font-medium tracking-[-0.02em] text-[rgba(0,0,0,0.95)]">
            Give in kind.
          </h1>
          <p className="mt-4 mb-0 text-[16px] md:text-[18px] leading-[26px] text-[#52524e]">
            Supporting Nigerian students across Egypt isn&apos;t only about money. Offer clothes, books, food, equipment, or your time and skills — tell us what you&apos;d like to share and we&apos;ll coordinate directly.
          </p>
        </header>

        <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7">
            <GiveInKindForm />
          </div>

          <aside className="lg:col-span-5 space-y-4">
            <h2 className="m-0 text-[18px] font-semibold text-[#000000]">
              Ways to contribute
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
              {EXAMPLES.map(({ icon: Icon, title, desc }) => (
                <div
                  key={title}
                  className="rounded-[12px] border border-black/8 bg-[#f9f9f8] p-4 flex items-start gap-3"
                >
                  <span className="shrink-0 w-9 h-9 rounded-[8px] bg-[#eef6f1] text-[#006837] inline-flex items-center justify-center">
                    <Icon size={17} />
                  </span>
                  <div>
                    <h3 className="m-0 text-[14px] font-semibold text-[#000000]">
                      {title}
                    </h3>
                    <p className="mt-0.5 mb-0 text-[13px] leading-[19px] text-[#615d59]">
                      {desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </aside>
        </div>
      </div>
    </PublicShell>
  );
}
