"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Check, Copy, ArrowRight } from "lucide-react";

const NSUE_INSTAPAY_NUMBER = "01206958100";
const NSUE_EMAIL = "nsuegypt@gmail.com";

const LEFT_CARDS = [
  {
    name: "Friend",
    tierLabel: "Open Gift",
    desc: "Every contribution — big or small — helps keep a Nigerian student supported in Egypt.",
    cta: "Give via InstaPay",
    primary: false,
    features: ["Supports the general student fund", "Fast, direct InstaPay transfer"],
  },
  {
    name: "Supporter",
    tierLabel: "Welcome & Care",
    desc: "Stand beside new arrivals and students navigating their first semester away from home.",
    cta: "Support a student",
    primary: false,
    features: ["New student welcome packs", "Academic & study assistance"],
  },
];

const RIGHT_CARDS = [
  {
    name: "Champion",
    recommended: true,
    tierLabel: "Welfare Priority",
    desc: "Back urgent student welfare when someone faces a medical, housing, or food emergency.",
    cta: "Become a Champion",
    primary: true,
    features: [
      "Emergency welfare & relief",
      "Medical & housing support",
      "Direct union stewardship",
    ],
  },
  {
    name: "Partner",
    recommended: false,
    tierLabel: "Community & Events",
    desc: "For alumni, families, and organisations sponsoring union programmes and student conferences.",
    cta: "Partner with NSUE",
    primary: false,
    href: "/give-in-kind",
    features: [
      "Event & conference sponsorship",
      "Programme & scholarship backing",
      "Direct coordination with NSUE",
    ],
  },
];

const WHERE_GIFT_GOES = [
  {
    title: "Welfare",
    desc: "Medical emergencies, urgent housing, and food support for students in need.",
    iconBg: "bg-[#fff5ed] text-[#dd5b00]",
  },
  {
    title: "Academics",
    desc: "Study materials, tutorials, seminars, and student conferences across Egypt.",
    iconBg: "bg-[#e6f3fe] text-[#0075de]",
  },
  {
    title: "New students",
    desc: "Arrival support, orientation, welcome packs, and help settling into campus life.",
    iconBg: "bg-[#f0faf2] text-[#14832b]",
  },
  {
    title: "Community",
    desc: "Independence Day, cultural gatherings, sports, and student chapter visitations.",
    iconBg: "bg-[#fff5fc] text-[#d13f9d]",
  },
];

export const DONATE_FAQS = [
  {
    q: "How do I donate money to NSUE?",
    a: `Send your gift directly through InstaPay to the official NSUE number (${NSUE_INSTAPAY_NUMBER}). There is no complicated form or account required.`,
  },
  {
    q: "Where does my money go?",
    a: "All contributions support Nigerian students across Egypt through welfare relief, academic programmes, new student onboarding, and community initiatives.",
  },
  {
    q: "Can I donate clothes, books, food, or services instead?",
    a: "Yes. Visit our Give in Kind page to tell us what you would like to offer, and your message will go straight to our team at nsuegypt@gmail.com.",
  },
  {
    q: "Can I sponsor an event or partner with NSUE?",
    a: "Yes. Reach out through the Give in Kind page or email nsuegypt@gmail.com, and our executives will coordinate with you directly.",
  },
  {
    q: "Who manages NSUE donations?",
    a: "All funds are stewarded by the elected NSUE Financial Secretary with oversight from the President and General Secretary.",
  },
];

function CheckIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0 text-[rgba(0,0,0,0.85)]"
      aria-hidden="true"
    >
      <path d="M3.5 8.2L6.5 11.2L12.5 4.8" />
    </svg>
  );
}

export function DonatePageClient() {
  const [copied, setCopied] = useState(false);
  const [openFaqs, setOpenFaqs] = useState<number[]>([]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(NSUE_INSTAPAY_NUMBER);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const scrollToInstaPay = () => {
    const el = document.getElementById("make-your-gift");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const toggleFaq = (idx: number) => {
    setOpenFaqs((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
  };

  return (
    <div
      className="mx-auto max-w-[1252px] px-5 pt-12 md:pt-[72px] pb-10 overflow-x-clip"
      style={{ fontFamily: "var(--ds-font-display)" }}
    >
      {/* HEADER */}
      <header className="text-center flex flex-col items-center">
        <h1 className="m-0 max-w-[960px] text-[40px] md:text-[80px] leading-[1.0] font-medium tracking-normal text-[rgba(0,0,0,0.95)]">
          One gift to lift a student.
        </h1>
        <p className="mt-5 mb-0 text-[16px] md:text-[18px] leading-[24px] text-[rgba(0,0,0,0.898)]">
          Supporting Nigerian students across Egypt
        </p>
      </header>

      {/* 1. PACKAGES (2 equal-height panels, refined copy) */}
      <section className="mt-12 grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Left Panel */}
        <div className="rounded-[12px] bg-[#f9f9f8] border border-black/8 p-6 sm:p-8 flex flex-col">
          <h2 className="m-0 text-[16px] font-medium text-[rgba(0,0,0,0.898)]">
            Simple ways to support students.
          </h2>

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-6 flex-1">
            {LEFT_CARDS.map((card) => (
              <div key={card.name} className="flex flex-col">
                <div className="sm:min-h-[196px] flex flex-col justify-between">
                  <div>
                    <h3 className="m-0 text-[22px] font-bold leading-[28px] text-[#000000]">
                      {card.name}
                    </h3>
                    <div className="mt-1.5 text-[16px] font-semibold leading-[24px] text-[#006837]">
                      {card.tierLabel}
                    </div>
                    <p className="mt-2 mb-0 text-[14px] leading-[20px] text-[#615d59]">
                      {card.desc}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={scrollToInstaPay}
                    className="mt-5 w-full inline-flex items-center justify-center min-h-[40px] px-4 py-2 rounded-[9999.01px] bg-[#ffffff] hover:bg-[#eef6f1] text-[#006837] text-[15px] font-medium cursor-pointer transition-colors border border-[#008751]/30"
                  >
                    {card.cta}
                  </button>
                </div>

                <div className="mt-6 pt-5 border-t border-black/8">
                  <div className="text-[13px] font-semibold text-[#000000] mb-2.5">
                    How it helps:
                  </div>
                  <ul className="list-none p-0 m-0 space-y-2 text-[14px] leading-[20px] text-[rgba(0,0,0,0.85)]">
                    {card.features.map((feat) => (
                      <li key={feat} className="flex items-center gap-2">
                        <CheckIcon />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Panel */}
        <div className="rounded-[12px] bg-[#f9f9f8] border border-black/8 p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <h2 className="m-0 text-[16px] font-medium text-[rgba(0,0,0,0.898)]">
              Bigger support for students who need it.
            </h2>

            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-6">
              {RIGHT_CARDS.map((card) => (
                <div key={card.name} className="flex flex-col">
                  <div className="sm:min-h-[196px] flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="m-0 text-[22px] font-bold leading-[28px] text-[#000000]">
                          {card.name}
                        </h3>
                        {card.recommended ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-[9999.01px] bg-[#008751] text-[#ffffff] text-[11px] font-semibold leading-[16px]">
                            Priority
                          </span>
                        ) : null}
                      </div>
                      <div className="mt-1.5 text-[16px] font-semibold leading-[24px] text-[#006837]">
                        {card.tierLabel}
                      </div>
                      <p className="mt-2 mb-0 text-[14px] leading-[20px] text-[#615d59]">
                        {card.desc}
                      </p>
                    </div>
                    {card.href ? (
                      <Link
                        href={card.href}
                        className="mt-5 w-full inline-flex items-center justify-center min-h-[40px] px-4 py-2 rounded-[9999.01px] text-[15px] font-medium no-underline transition-colors bg-[#ffffff] hover:bg-[#eef6f1] text-[#006837] border border-[#008751]/30"
                      >
                        {card.cta}
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={scrollToInstaPay}
                        className={`mt-5 w-full inline-flex items-center justify-center min-h-[40px] px-4 py-2 rounded-[9999.01px] text-[15px] font-medium cursor-pointer transition-colors ${
                          card.primary
                            ? "bg-[#008751] hover:bg-[#006b3f] text-[#ffffff]"
                            : "bg-[#ffffff] hover:bg-[#eef6f1] text-[#006837] border border-[#008751]/30"
                        }`}
                      >
                        {card.cta}
                      </button>
                    )}
                  </div>

                  <div className="mt-6 pt-5 border-t border-black/8">
                    <div className="text-[13px] font-semibold text-[#000000] mb-2.5">
                      How it helps:
                    </div>
                    <ul className="list-none p-0 m-0 space-y-2 text-[14px] leading-[20px] text-[rgba(0,0,0,0.85)]">
                      {card.features.map((feat) => (
                        <li key={feat} className="flex items-center gap-2">
                          <CheckIcon />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Give in kind */}
          <div className="mt-6 pt-5 border-t border-black/8">
            <div className="text-[14px] font-bold text-[#000000]">
              Give in kind
            </div>
            <p className="mt-1 mb-0 text-[14px] leading-[20px] text-[#615d59]">
              Want to donate clothes, books, food, equipment, or your skills/service?{" "}
              <Link
                href="/give-in-kind"
                className="text-[#006837] font-medium underline hover:opacity-75"
              >
                Tell us what you&apos;d like to give →
              </Link>
            </p>
          </div>
        </div>
      </section>

      {/* 2. SIMPLE INSTAPAY DONATION BOX */}
      <section
        id="make-your-gift"
        className="mt-16 md:mt-[96px] mx-auto max-w-[680px] scroll-mt-24"
      >
        <div className="rounded-[18px] border border-[#008751]/20 bg-[#ffffff] shadow-[0_0.7px_1.462px_rgba(0,0,0,0.016),0_3px_12px_rgba(0,0,0,0.04)] p-6 sm:p-9 text-center">
          <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#eef6f1] text-[#006837] text-[12px] font-semibold">
            Direct Money Donation
          </span>
          <h2 className="mt-4 m-0 text-[28px] sm:text-[34px] font-semibold leading-[1.15] tracking-[-0.02em] text-[#000000]">
            Donate via InstaPay
          </h2>
          <p className="mt-2.5 mb-0 text-[15px] leading-[22px] text-[#615d59] max-w-[520px] mx-auto">
            Send any amount directly to the official Nigerian Students&apos; Union in Egypt (NSUE) InstaPay number below.
          </p>

          <div className="mt-6 rounded-[14px] border border-[#008751]/25 bg-[#f6fbf8] px-5 py-5 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-center sm:text-left">
              <div className="text-[12px] font-medium uppercase tracking-wider text-[#006837]">
                NSUE InstaPay Number
              </div>
              <div className="mt-1 text-[28px] sm:text-[32px] font-bold tracking-tight text-[#000000] font-mono">
                {NSUE_INSTAPAY_NUMBER}
              </div>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center justify-center gap-2 h-[42px] px-5 rounded-full bg-[#008751] hover:bg-[#006b3f] text-white text-[14px] font-medium border-0 cursor-pointer transition-colors shrink-0"
            >
              {copied ? <Check size={16} /> : <Copy size={16} />}
              <span>{copied ? "Copied!" : "Copy number"}</span>
            </button>
          </div>

          <p className="mt-5 mb-0 text-[13px] leading-[20px] text-[#615d59]">
            Questions or need to share a transfer note? Email us at{" "}
            <a
              href={`mailto:${NSUE_EMAIL}`}
              className="text-[#006837] font-medium underline"
            >
              {NSUE_EMAIL}
            </a>
            .
          </p>

          <div className="mt-6 pt-5 border-t border-black/8 flex flex-wrap items-center justify-center gap-2 text-[14px] text-[#615d59]">
            <span>Prefer to give clothes, books, food, or a service?</span>
            <Link
              href="/give-in-kind"
              className="inline-flex items-center gap-1 text-[#006837] font-semibold no-underline hover:underline"
            >
              Give in kind <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </section>

      {/* 3. WHERE YOUR GIFT GOES (4 cards) */}
      <section className="mt-20 md:mt-[120px]">
        <h2 className="m-0 text-[32px] md:text-[54px] leading-[1.06] font-medium tracking-[-0.02em] text-[rgba(0,0,0,0.95)]">
          Where your gift goes
        </h2>

        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {WHERE_GIFT_GOES.map((item) => (
            <div
              key={item.title}
              className="rounded-[12px] bg-[#f9f9f8] border border-black/8 p-6 flex flex-col justify-between"
            >
              <div>
                <span
                  className={`inline-flex items-center justify-center w-9 h-9 rounded-[8px] text-[14px] font-semibold ${item.iconBg}`}
                  aria-hidden="true"
                >
                  <CheckIcon />
                </span>
                <h3 className="mt-4 mb-0 text-[18px] font-semibold text-[#000000]">
                  {item.title}
                </h3>
                <p className="mt-2 mb-0 text-[14px] leading-[21px] text-[#615d59]">
                  {item.desc}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 4. QUESTIONS & ANSWERS */}
      <section className="mt-20 md:mt-[120px]">
        <h2 className="m-0 text-[32px] md:text-[54px] leading-[1.06] font-medium tracking-[-0.02em] text-[rgba(0,0,0,0.95)]">
          Questions &amp; answers
        </h2>

        <div className="mt-8 border-t border-black/10">
          {DONATE_FAQS.map((item, idx) => {
            const isOpen = openFaqs.includes(idx);
            return (
              <div key={item.q} className="border-b border-black/10">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => toggleFaq(idx)}
                  className="w-full py-5 flex items-center justify-between gap-4 text-left bg-transparent border-0 cursor-pointer"
                >
                  <span className="text-[16px] font-semibold leading-[24px] text-[#000000]">
                    {item.q}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`shrink-0 w-5 h-5 flex items-center justify-center text-[20px] font-normal text-[#615d59] transition-transform duration-200 ${
                      isOpen ? "rotate-45" : ""
                    }`}
                  >
                    +
                  </span>
                </button>
                {isOpen ? (
                  <div className="pb-5 pr-8 text-[15px] leading-[22px] text-[#615d59]">
                    {item.a}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>

        <p className="mt-6 mb-0 text-[14px] text-[#615d59]">
          Still have more questions?{" "}
          <Link
            href="/give-in-kind"
            className="text-[#000000] font-medium underline hover:opacity-75"
          >
            Contact the union.
          </Link>
        </p>
      </section>

      {/* 5. FINAL SECTION */}
      <section className="mt-20 md:mt-[120px] pt-8 pb-8 text-center flex flex-col items-center">
        <h2 className="m-0 max-w-[960px] text-[40px] md:text-[64px] leading-[1.05] font-medium tracking-[-0.02em] text-[rgba(0,0,0,0.95)]">
          Every gift helps a student stay.
        </h2>
        <div className="mt-7 flex flex-col min-[375px]:flex-row items-stretch min-[375px]:items-center justify-center gap-2.5 w-full min-[375px]:w-auto">
          <button
            type="button"
            onClick={scrollToInstaPay}
            className="inline-flex items-center justify-center h-[44px] px-[23px] rounded-[9999.01px] bg-[#008751] hover:bg-[#006b3f] text-[#ffffff] text-[16px] font-medium cursor-pointer transition-colors"
          >
            Donate via InstaPay
          </button>
          <Link
            href="/give-in-kind"
            className="inline-flex items-center justify-center h-[44px] px-[23px] rounded-[9999.01px] bg-[#ffffff] hover:bg-[#eef6f1] text-[#006837] border border-[#008751]/30 text-[16px] font-medium no-underline transition-colors"
          >
            Give in kind
          </Link>
        </div>
      </section>
    </div>
  );
}
