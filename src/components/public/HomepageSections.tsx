"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { getButtonClasses, useToast } from "@/components/ui";
import { NSUE_EVENTS } from "@/data/events";
import type { HomepageConfig } from "@/lib/public/site-data";
import { usePublicSite } from "./PublicSiteContext";
import CircularCarousel from "./CircularCarousel";

const EGYPT_STUDENT_CAROUSEL_ITEMS = [
  {
    src: "/assets/hero/nsue-secretariat.jpg",
    alt: "Nigerian students gathered at the NSUE Secretariat in Cairo",
    title: "NSUE Community",
    subtitle: "Union Secretariat, Cairo",
  },
  {
    src: "/assets/hero/nsue-eid-gathering.webp",
    alt: "Nigerian students celebrating Eid al-Fitr together at the NSUE Secretariat in Nasr City, Cairo",
    title: "Eid al-Fitr Gathering",
    subtitle: "Nasr City, Cairo",
  },
  {
    src: "/assets/hero/nsue-alazhar-graduate.jpg",
    alt: "Nigerian scholar Sa'eedah AbdulAzeez honored as top graduating student at Al-Azhar University in Cairo",
    title: "Al-Azhar Excellence",
    subtitle: "Top Graduate, Cairo",
  },
  {
    src: "/assets/hero/nsue-president-address.webp",
    alt: "NSUE President addressing Nigerian students during a student recognition event in Cairo",
    title: "Student Leadership",
    subtitle: "Nasr City, Cairo",
  },
  {
    src: "/assets/hero/nsue-culture-ministry.jpg",
    alt: "NSUE representatives receiving an award plaque at the Egyptian Ministry of Culture in Cairo",
    title: "Cultural Exchange",
    subtitle: "Ministry of Culture, Cairo",
  },
  {
    src: "/assets/hero/nsue-aswan-excursion.jpg",
    alt: "Nigerian students in Egypt during an NSUE educational excursion at the Aswan High Dam",
    title: "Aswan Excursion",
    subtitle: "Upper Egypt",
  },
  {
    src: "/assets/hero/nsue-field-trip.jpg",
    alt: "Nigerian students posing together outdoors during an NSUE student trip in Egypt",
    title: "Brotherhood in Egypt",
    subtitle: "Student Field Trip",
  },
];

const WORKSPACE_SHOWCASE_CARDS = [
  {
    name: "Product & Launch",
    gradient: "from-[#1a1f2e] to-[#2e3b56]",
    favorites: ["Preparedness reviews", "Capacity plan", "Launch tracker"],
    teamspaces: ["Product Specs", "Release Notes"],
  },
  {
    name: "Creative Studio",
    gradient: "from-[#4a2b13] to-[#8c4e20]",
    favorites: ["Campaign calendar", "Development notes", "Production hub"],
    teamspaces: ["Company OS", "Brand Studio"],
  },
  {
    name: "Design Systems",
    gradient: "from-[#391463] to-[#6a26b8]",
    favorites: ["Component audit", "Release notes", "Design system"],
    teamspaces: ["Core Tokens", "Accessibility"],
  },
  {
    name: "Finance & Ops",
    gradient: "from-[#4a5718] to-[#7c8c2b]",
    favorites: ["Quarterly budget", "Vendor review", "Headcount plan"],
    teamspaces: ["GTM OS", "Operations"],
  },
  {
    name: "Engineering",
    gradient: "from-[#3c434d] to-[#626b77]",
    favorites: ["Architecture RFCs", "Incident runbook", "Roadmap"],
    teamspaces: ["Platform Eng", "API Docs"],
  },
];

function DualActionCtas({
  primaryLabel = "Get Involved today",
  primaryHref,
  secondaryLabel = "Support a student",
  secondaryHref = "/donate",
  heroStyle = false,
}: {
  primaryLabel?: string;
  primaryHref?: string;
  secondaryLabel?: string;
  secondaryHref?: string;
  heroStyle?: boolean;
}) {
  const { showToast } = useToast();
  const isJoinPlaceholder = !primaryHref || primaryHref === "#join-nsue";

  const renderPrimary = (className: string, style?: React.CSSProperties) => {
    if (isJoinPlaceholder) {
      return (
        <button
          type="button"
          onClick={() => showToast("Student portal registration is coming soon.")}
          className={`${className} cursor-pointer border-0`}
          style={style}
        >
          {primaryLabel}
        </button>
      );
    }
    return (
      <Link href={primaryHref} className={className} style={style}>
        {primaryLabel}
      </Link>
    );
  };

  if (heroStyle) {
    return (
      <div
        className="mt-0 flex flex-col min-[375px]:flex-row items-stretch min-[375px]:items-center justify-center gap-[8px] w-full min-[375px]:w-auto px-4 min-[375px]:px-0"
        style={{ fontFamily: "var(--ds-font-display)" }}
      >
        {renderPrimary(
          "inline-flex items-center justify-center h-[44px] px-[23px] py-[6px] rounded-[9999.01px] bg-[var(--ds-btn-primary-bg)] text-[var(--ds-btn-primary-fg)] hover:bg-[var(--ds-btn-primary-bg-hover)] text-[16px] font-medium leading-[24px] whitespace-nowrap select-none transition-colors duration-150 w-full min-[375px]:w-auto"
        )}
        <Link
          href={secondaryHref}
          className="inline-flex items-center justify-center h-[44px] px-[23px] py-[6px] rounded-[9999.01px] bg-[#ffffff] text-[#006837] border border-[#008751]/30 hover:bg-[#eef6f1] text-[16px] font-medium leading-[24px] whitespace-nowrap select-none transition-colors duration-150 w-full min-[375px]:w-auto"
        >
          {secondaryLabel}
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-7 flex flex-col min-[375px]:flex-row items-stretch min-[375px]:items-center justify-center gap-3 w-full min-[375px]:w-auto px-4 min-[375px]:px-0">
      {renderPrimary(
        getButtonClasses({
          variant: "primary",
          size: "lg",
          className: "w-full min-[375px]:w-auto",
        }),
        { borderRadius: "var(--ds-btn-radius)" }
      )}
      <Link
        href={secondaryHref}
        className={getButtonClasses({
          variant: "secondary",
          size: "lg",
          className: "w-full min-[375px]:w-auto",
        })}
        style={{ borderRadius: "var(--ds-btn-radius)" }}
      >
        {secondaryLabel}
      </Link>
    </div>
  );
}

const ORBIT_ITEMS = [
  { id: "whatsapp", label: "WhatsApp", type: "mask" as const, src: "/assets/orbit/whatsapp.svg", color: "#25D366" },
  { id: "university", label: "University", type: "university" as const },
  { id: "health", label: "Health and welfare", type: "health" as const },
  { id: "housing", label: "Housing", type: "housing" as const },
  { id: "passport", label: "Residency and visa", type: "passport" as const },
  { id: "airport", label: "Airport pickup and arrivals", type: "airport" as const },
  { id: "donations", label: "Donations", type: "donations" as const },
  { id: "support", label: "Money and tuition support", type: "support" as const },
  { id: "nsue", label: "NSUE", type: "nsue" as const },
  { id: "nigeria", label: "Nigeria", type: "nigeria" as const },
  { id: "egypt", label: "Egypt", type: "egypt" as const },
  { id: "gradcap", label: "Academics", type: "gradcap" as const },
];

const NSUE_TABS = [
  {
    id: "welfare",
    label: "Welfare",
    col1: "Request",
    col2: "Status",
    rows: [
      { title: "Airport pickup", badge: "Confirmed", badgeClass: "bg-[#d0f4d8] text-[#0f6220]" },
      { title: "Housing search", badge: "In progress", badgeClass: "bg-[#ffe4af] text-[#a16c00]" },
      { title: "Medical support", badge: "Urgent", badgeClass: "bg-[#fdd3cd] text-[#b01601]" },
    ],
    question: "A new student just landed and needs somewhere to stay.",
    reply: "On it, I'll connect them with a senior near campus first...",
  },
  {
    id: "academics",
    label: "Academics",
    col1: "Resource",
    col2: "Level",
    rows: [
      { title: "Past questions", badge: "Year 1–4", badgeClass: "bg-[#e6f3fe] text-[#005bab]" },
      { title: "Study group", badge: "All faculties", badgeClass: "bg-[#eadbfa] text-[#562983]" },
      { title: "Exam timetable", badge: "Updated", badgeClass: "bg-[#d0f4d8] text-[#0f6220]" },
    ],
    question: "Help me find past questions for my second-year exams.",
    reply: "Found them. I'll share the most recent set first...",
  },
  {
    id: "donations",
    label: "Donations",
    col1: "Appeal",
    col2: "Priority",
    rows: [
      { title: "Medical appeal", badge: "High", badgeClass: "bg-[#fdd3cd] text-[#b01601]" },
      { title: "Tuition support", badge: "Active", badgeClass: "bg-[#ffe4af] text-[#a16c00]" },
      { title: "Welcome packs", badge: "Open", badgeClass: "bg-[#e6f3fe] text-[#005bab]" },
    ],
    question: "Show me which welfare appeals still need our support.",
    reply: "The medical appeal is most urgent, so that's first...",
  },
];

function OrbitBadgeContent({ item }: { item: (typeof ORBIT_ITEMS)[number] }) {
  if (item.type === "mask") {
    return (
      <span
        role="img"
        aria-label={item.label}
        className="block w-[52%] h-[52%]"
        style={{
          backgroundColor: item.color,
          WebkitMaskImage: `url(${item.src})`,
          maskImage: `url(${item.src})`,
          WebkitMaskRepeat: "no-repeat",
          maskRepeat: "no-repeat",
          WebkitMaskPosition: "center",
          maskPosition: "center",
          WebkitMaskSize: "contain",
          maskSize: "contain",
        }}
      />
    );
  }
  if (item.type === "nsue") {
    return (
      <img
        src="/assets/website/nsue-logo.png"
        alt="NSUE"
        className="w-[74%] h-[74%] object-contain"
      />
    );
  }
  if (item.type === "nigeria") {
    return (
      <svg viewBox="0 0 36 36" className="w-[58%] h-[58%] rounded-full" aria-label="Nigeria flag">
        <clipPath id="ng-circle">
          <circle cx="18" cy="18" r="18" />
        </clipPath>
        <g clipPath="url(#ng-circle)">
          <rect x="0" y="0" width="12" height="36" fill="#008751" />
          <rect x="12" y="0" width="12" height="36" fill="#FFFFFF" />
          <rect x="24" y="0" width="12" height="36" fill="#008751" />
        </g>
        <circle cx="18" cy="18" r="17.5" fill="none" stroke="rgba(0,0,0,0.08)" />
      </svg>
    );
  }
  if (item.type === "egypt") {
    return (
      <svg viewBox="0 0 36 36" className="w-[58%] h-[58%] rounded-full" aria-label="Egypt flag">
        <clipPath id="eg-circle">
          <circle cx="18" cy="18" r="18" />
        </clipPath>
        <g clipPath="url(#eg-circle)">
          <rect x="0" y="0" width="36" height="12" fill="#CE1126" />
          <rect x="0" y="12" width="36" height="12" fill="#FFFFFF" />
          <rect x="0" y="24" width="36" height="12" fill="#000000" />
          <path d="M18 14l1.6 3.5h-1.1v2.2h-1v-2.2h-1.1L18 14z" fill="#C09300" />
        </g>
        <circle cx="18" cy="18" r="17.5" fill="none" stroke="rgba(0,0,0,0.08)" />
      </svg>
    );
  }
  if (item.type === "gradcap") {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="#191918"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-[52%] h-[52%]"
        aria-label="Graduation cap"
      >
        <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
        <path d="M6 12v5c3 3 9 3 12 0v-5" />
      </svg>
    );
  }

  const lineProps = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "#008751",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className: "w-[52%] h-[52%]",
    "aria-label": item.label,
  };

  if (item.type === "university") {
    return (
      <svg {...lineProps}>
        <path d="M3 9l9-5 9 5" />
        <path d="M4 9h16" />
        <path d="M6 9v9" />
        <path d="M10 9v9" />
        <path d="M14 9v9" />
        <path d="M18 9v9" />
        <path d="M3 18h18" />
        <path d="M2 21h20" />
      </svg>
    );
  }
  if (item.type === "health") {
    return (
      <svg {...lineProps}>
        <path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6V3z" />
      </svg>
    );
  }
  if (item.type === "housing") {
    return (
      <svg {...lineProps}>
        <path d="M3 10.5L12 3l9 7.5" />
        <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" />
        <circle cx="12" cy="12.5" r="2" />
        <path d="M12 14.5v4" />
        <path d="M12 17h2" />
      </svg>
    );
  }
  if (item.type === "passport") {
    return (
      <svg {...lineProps}>
        <rect x="5" y="3" width="14" height="18" rx="2" />
        <circle cx="12" cy="10.5" r="3.5" />
        <path d="M8.5 10.5h7" />
        <path d="M12 7v7" />
        <path d="M9 17h6" />
      </svg>
    );
  }
  if (item.type === "airport") {
    return (
      <svg {...lineProps}>
        <path d="M21 3c-1.5-.3-3.5.3-4.8 1.6L13 7.8 5 5.8 3.5 7.3l6.2 3.8-2.9 2.9-2.8-.6-1.2 1.2 3.4 2 2 3.4 1.2-1.2-.6-2.8 2.9-2.9 3.8 6.2 1.5-1.5-2-8 3.2-3.2C20.7 6.5 21.3 4.5 21 3z" />
      </svg>
    );
  }
  if (item.type === "donations") {
    return (
      <svg {...lineProps}>
        <path d="M13 11.5C13 11.5 8.5 8.8 8.5 5.8C8.5 4.2 9.8 3.2 11.1 3.2C12 3.2 12.6 3.7 13 4.3C13.4 3.7 14 3.2 14.9 3.2C16.2 3.2 17.5 4.2 17.5 5.8C17.5 8.8 13 11.5 13 11.5Z" />
        <path d="M3 14h3v6H3" />
        <path d="M6 14.5h4c1 0 1.8.6 2.2 1.5h4.3a1.5 1.5 0 0 1 0 3H10l-4-1" />
      </svg>
    );
  }
  return (
    <svg {...lineProps}>
      <circle cx="12" cy="12" r="10.2" />
      <path d="M5.5 15V9l3.6 6V9" />
      <path d="M4.8 12h5" />
      <path d="M13.8 9h-2.5v6h2.5" />
      <path d="M11.3 12h2" />
      <path d="M18.3 10.2a1.5 1.5 0 0 0-2.7.9V15h2.9" />
      <path d="M14.8 12.5h2.4" />
    </svg>
  );
}

const COMMUNITY_SOURCES = [
  { name: "WhatsApp", label: "Student messages", icon: "/assets/orbit/whatsapp.svg", color: "#25D366" },
  { name: "Google Forms", label: "Welfare requests", icon: "/assets/orbit/googleforms.svg", color: "#7248B9" },
  { name: "Gmail", label: "Union enquiries", icon: "/assets/orbit/gmail.svg", color: "#EA4335" },
  { name: "Telegram", label: "Chapter updates", icon: "/assets/orbit/telegram.svg", color: "#26A5E4" },
  { name: "Donations", label: "Gifts and pledges", icon: null, color: "#E4405F" },
];

const MORE_ICONS = [
  { label: "Discord", src: "/assets/orbit/discord.svg", color: "#5865F2" },
  { label: "YouTube", src: "/assets/orbit/youtube.svg", color: "#FF0000" },
  { label: "Google Drive", src: "/assets/orbit/googledrive.svg", color: "#4285F4" },
  { label: "Google Docs", src: "/assets/orbit/googledocs.svg", color: "#4285F4" },
  { label: "Google Calendar", src: "/assets/orbit/googlecalendar.svg", color: "#4285F4" },
  { label: "Zoom", src: "/assets/orbit/zoom.svg", color: "#0B5CFF" },
  { label: "Instagram", src: "/assets/orbit/instagram.svg", color: "#E4405F" },
];

const HUB_INCOMING_PATHS = [
  { d: "M 0 32 L 130 184", color: "#25D366", delay: "0s" },
  { d: "M 0 108 L 130 184", color: "#7248B9", delay: "0.52s" },
  { d: "M 0 184 L 130 184", color: "#EA4335", delay: "1.04s" },
  { d: "M 0 260 L 130 184", color: "#26A5E4", delay: "1.56s" },
  { d: "M 0 336 L 130 184", color: "#E4405F", delay: "2.08s" },
];

const HUB_OUTGOING_PATHS = [
  { d: "M 130 184 L 260 32", color: "#0075DE", delay: "0.35s" },
  { d: "M 130 184 L 260 108", color: "#DD5B00", delay: "0.87s" },
  { d: "M 130 184 L 260 184", color: "#D13F9D", delay: "1.39s" },
  { d: "M 130 184 L 260 260", color: "#27918D", delay: "1.91s" },
  { d: "M 130 184 L 260 336", color: "#1AAE39", delay: "2.35s" },
];

const STACKED_INCOMING_PATHS = [
  { d: "M 52 0 L 172 64", color: "#25D366", delay: "0s" },
  { d: "M 112 0 L 172 64", color: "#7248B9", delay: "0.52s" },
  { d: "M 172 0 L 172 64", color: "#EA4335", delay: "1.04s" },
  { d: "M 232 0 L 172 64", color: "#26A5E4", delay: "1.56s" },
  { d: "M 292 0 L 172 64", color: "#E4405F", delay: "2.08s" },
];

const STACKED_OUTGOING_PATHS = [
  { d: "M 172 0 L 40 64", color: "#0075DE", delay: "0.35s" },
  { d: "M 172 0 L 106 64", color: "#DD5B00", delay: "0.87s" },
  { d: "M 172 0 L 172 64", color: "#D13F9D", delay: "1.39s" },
  { d: "M 172 0 L 238 64", color: "#27918D", delay: "1.91s" },
  { d: "M 172 0 L 304 64", color: "#1AAE39", delay: "2.35s" },
];

const NSUE_HUB_BLOCKS = [
  {
    title: "Academic Support",
    iconBg: "bg-[#e6f3fe]",
    iconColor: "text-[#0075de]",
    barsA: ["w-full", "w-[67%]", "w-[85%]"],
    barsB: ["w-[40%]", "w-[94%]", "w-[60%]"],
  },
  {
    title: "Welfare",
    iconBg: "bg-[#fff5ed]",
    iconColor: "text-[#dd5b00]",
    barsA: ["w-[88%]", "w-[62%]", "w-[79%]"],
    barsB: ["w-[46%]", "w-[90%]", "w-[55%]"],
  },
  {
    title: "Student Affairs",
    iconBg: "bg-[#fff5fc]",
    iconColor: "text-[#d13f9d]",
    barsA: ["w-[92%]", "w-[70%]", "w-[82%]"],
    barsB: ["w-[42%]", "w-[88%]", "w-[64%]"],
  },
  {
    title: "Donations",
    iconBg: "bg-[#f2fafa]",
    iconColor: "text-[#27918d]",
    barsA: ["w-[85%]", "w-[65%]", "w-[80%]"],
    barsB: ["w-[50%]", "w-[92%]", "w-[58%]"],
  },
];

function BrandMaskIcon({
  src,
  color,
  label,
  className = "w-6 h-6",
}: {
  src: string;
  color: string;
  label: string;
  className?: string;
}) {
  return (
    <span
      role="img"
      aria-label={label}
      className={`block shrink-0 ${className}`}
      style={{
        backgroundColor: color,
        WebkitMaskImage: `url(${src})`,
        maskImage: `url(${src})`,
        WebkitMaskRepeat: "no-repeat",
        maskRepeat: "no-repeat",
        WebkitMaskPosition: "center",
        maskPosition: "center",
        WebkitMaskSize: "contain",
        maskSize: "contain",
      }}
    />
  );
}

export function HomepageSections() {
  const [heroPaused, setHeroPaused] = useState(false);
  const [orbitPaused, setOrbitPaused] = useState(false);
  const [orbitTabIdx, setOrbitTabIdx] = useState(0);
  const [brainPaused, setBrainPaused] = useState(false);
  const [deckFrontIdx, setDeckFrontIdx] = useState(0);
  const [deckLeavingIdx, setDeckLeavingIdx] = useState<number | null>(null);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(true);
  const brainVideoRef = useRef<HTMLVideoElement>(null);
  const carouselRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (brainPaused) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    let timeoutId: number | undefined;
    const intervalId = window.setInterval(() => {
      setDeckFrontIdx((prev) => {
        setDeckLeavingIdx(prev);
        timeoutId = window.setTimeout(() => setDeckLeavingIdx(null), 480);
        return (prev + 1) % COMMUNITY_SOURCES.length;
      });
    }, 3000);
    return () => {
      window.clearInterval(intervalId);
      if (timeoutId) window.clearTimeout(timeoutId);
    };
  }, [brainPaused]);

  const updateCarouselArrows = useCallback(() => {
    const el = carouselRef.current;
    if (!el) return;
    setCanScrollPrev(el.scrollLeft > 4);
    setCanScrollNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateCarouselArrows();
    window.addEventListener("resize", updateCarouselArrows);
    return () => window.removeEventListener("resize", updateCarouselArrows);
  }, [updateCarouselArrows]);

  const scrollCarousel = (dir: -1 | 1) => {
    const el = carouselRef.current;
    if (!el) return;
    const step = window.innerWidth >= 840 ? 516 : 352;
    el.scrollBy({ left: dir * step, behavior: "smooth" });
  };

  useEffect(() => {
    if (orbitPaused) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const id = window.setInterval(() => {
      setOrbitTabIdx((prev) => (prev + 1) % NSUE_TABS.length);
    }, 8500);
    return () => window.clearInterval(id);
  }, [orbitPaused]);

  const activeOrbitTab = NSUE_TABS[orbitTabIdx];

  const toggleBrain = () => {
    setBrainPaused((prev) => {
      const next = !prev;
      if (brainVideoRef.current) {
        if (next) brainVideoRef.current.pause();
        else void brainVideoRef.current.play().catch(() => {});
      }
      return next;
    });
  };

  const { homepage } = usePublicSite();
  const heroOverride: Partial<HomepageConfig> | null =
    homepage.heroTitle && homepage.heroTitle !== "One union. Every Nigerian student in Egypt."
      ? homepage
      : null;

  return (
    <div className="w-full">
      {/* SECTION 1: Hero */}
      <section className="mx-auto max-w-[1252px] px-5 pt-12 md:pt-[80px] text-center flex flex-col items-center">
        <h1
          className="m-0 mb-[32px] max-w-[1204px] text-[rgba(0,0,0,0.95)]"
          style={{
            fontFamily: "var(--ds-font-display)",
            fontSize: "clamp(36px, 8.5vw, 80px)",
            lineHeight: 1.0,
            fontWeight: 500,
            letterSpacing: "normal",
          }}
        >
          {heroOverride?.heroTitle ? (
            heroOverride.heroTitle
          ) : (
            <>
              A helping hand for
              <br /> every student in Egypt.
            </>
          )}
        </h1>

        <p
          className="mt-0 mb-[32px] max-w-[760px] text-[16px] lg:text-[18px] leading-[24px] lg:leading-[28px] text-[rgba(0,0,0,0.898)]"
          style={{
            fontFamily: "var(--ds-font-display)",
            fontWeight: 400,
            letterSpacing: "normal",
          }}
        >
          {heroOverride?.heroSubtitle ||
            "NSUE turns our shared strength into the support every student truly needs."}
        </p>

        <DualActionCtas
          primaryLabel={heroOverride?.primaryCtaLabel || "Get Involved today"}
          primaryHref={heroOverride?.primaryCtaHref}
          secondaryLabel={heroOverride?.secondaryCtaLabel || "Support a student"}
          secondaryHref={heroOverride?.secondaryCtaHref || "/donate"}
          heroStyle
        />

        {/* Interactive Desktop Showcase Stage */}
        <div
          className="relative mt-[48px] w-full rounded-[20px] overflow-hidden border border-[var(--ds-border-hairline)] shadow-sm bg-cover bg-center p-2 sm:p-3 md:p-4 min-h-[420px] sm:min-h-[540px] md:min-h-[680px] flex flex-col items-center justify-center"
          style={{
            backgroundImage: "url('/assets/website/hero-desktop-wallpaper.jpg')",
          }}
        >
          <div className="relative w-full h-[400px] sm:h-[520px] md:h-[640px] text-white">
            <CircularCarousel
              items={EGYPT_STUDENT_CAROUSEL_ITEMS}
              preset="cylinder"
              intro="rise"
              cardWidth={420}
              aspectRatio={1}
              autoplay={heroPaused ? "off" : "drift"}
              speed={14}
              fadeColor="#0d1a14"
              captions
            />
          </div>

          <button
            type="button"
            aria-label={heroPaused ? "Resume animation" : "Pause animation"}
            onClick={() => setHeroPaused((p) => !p)}
            className="absolute bottom-4 right-4 w-8 h-8 rounded-full bg-black/75 text-white text-[11px] flex items-center justify-center cursor-pointer hover:bg-black"
          >
            {heroPaused ? "▶" : "❚❚"}
          </button>
        </div>
      </section>

      {/* SECTION 2: NSUE knows what new students don't */}
      <section
        id="how-to"
        className="mx-auto max-w-[1252px] px-5 pt-[80px] md:pt-[160px]"
      >
        <h2
          className="m-0 text-center"
          style={{
            fontFamily: "var(--ds-font-display)",
            fontSize: "var(--ds-h2-size)",
            lineHeight: "var(--ds-h2-lh)",
            fontWeight: "var(--ds-h2-weight)",
          }}
        >
          NSUE knows what new students don’t.
        </h2>

        <div
          className={`nsue-orbit-stage mt-8 ${orbitPaused ? "nsue-orbit-paused" : ""}`}
        >
          {/* 12-Icon Counter-Clockwise Oval Orbit (behind card) */}
          <div className="nsue-orbit-rail" aria-hidden="true">
            {ORBIT_ITEMS.map((item, idx) => (
              <div
                key={item.id}
                className="nsue-orbit-motion"
                style={{ "--orbit-index": idx } as React.CSSProperties}
              >
                <div className="nsue-orbit-badge">
                  <OrbitBadgeContent item={item} />
                </div>
              </div>
            ))}
          </div>

          {/* Center NSUE HQ Card + Overlapping Chat Bubbles */}
          <div className="relative z-[2] w-[330px] sm:w-[391px] pb-[76px]">
            <div className="nsue-orbit-card-mask relative rounded-[16px] bg-[#ffffff] border border-black/10 shadow-[0_0.7px_1.462px_rgba(0,0,0,0.016),0_3px_9px_rgba(0,0,0,0.03)] overflow-hidden h-[410px] sm:h-[460px]">
              {/* Header Cover Image (own asset) */}
              <div
                className="h-[116px] sm:h-[144px] bg-cover bg-center"
                style={{ backgroundImage: "url('/assets/website/hero-ambitions-cover.jpg')" }}
              />

              <div className="px-5 pt-4 pb-6 text-[#191918]" style={{ fontFamily: "var(--ds-font-display)" }}>
                {/* Card Title */}
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-[6px] bg-[#f6f5f4] border border-black/8">
                    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                      <path d="M2.5 7.2L8 2.5l5.5 4.7V13.5a.8.8 0 0 1-.8.8H3.3a.8.8 0 0 1-.8-.8V7.2z" />
                    </svg>
                  </span>
                  <h3 className="m-0 text-[22px] sm:text-[26px] font-bold tracking-[-0.02em] leading-[1.2]">
                    NSUE HQ
                  </h3>
                </div>

                {/* Tabs: Welfare · Academics · Donations */}
                <div className="mt-3 flex items-center gap-1.5 text-[13px] font-medium">
                  {NSUE_TABS.map((tab, idx) => {
                    const active = idx === orbitTabIdx;
                    return (
                      <React.Fragment key={tab.id}>
                        {idx > 0 ? <span className="text-[#a39e98] select-none">·</span> : null}
                        <button
                          type="button"
                          onClick={() => setOrbitTabIdx(idx)}
                          className={`px-2.5 py-1 rounded-full cursor-pointer transition-colors ${
                            active
                              ? "bg-[#191918] text-[#ffffff]"
                              : "bg-[#f6f5f4] text-[#615d59] hover:bg-[#dfdcd9]"
                          }`}
                        >
                          {tab.label}
                        </button>
                      </React.Fragment>
                    );
                  })}
                </div>

                {/* Table Header & Animated Rows */}
                <div key={activeOrbitTab.id} className="mt-4 border-t border-black/8 pt-2.5">
                  <div className="grid grid-cols-[1fr_auto] gap-3 text-[11px] uppercase tracking-[0.04em] text-[#78736f] pb-1.5">
                    <span>{activeOrbitTab.col1}</span>
                    <span>{activeOrbitTab.col2}</span>
                  </div>
                  <div className="divide-y divide-black/6">
                    {activeOrbitTab.rows.map((row, rIdx) => (
                      <div
                        key={row.title}
                        className="nsue-row-enter flex items-center justify-between py-2.5 text-[14px]"
                        style={{ animationDelay: `${rIdx * 70}ms` }}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <svg
                            width="14"
                            height="14"
                            viewBox="0 0 16 16"
                            fill="none"
                            stroke="#78736f"
                            strokeWidth="1.35"
                            className="shrink-0"
                            aria-hidden="true"
                          >
                            <rect x="3" y="2" width="10" height="12" rx="1.8" />
                            <path d="M5.5 6h5M5.5 8.8h5M5.5 11.4h3" />
                          </svg>
                          <span className="truncate font-medium text-[#191918]">{row.title}</span>
                        </div>
                        <span
                          className={`shrink-0 px-2 py-0.5 rounded-full text-[11px] font-medium ${row.badgeClass}`}
                        >
                          {row.badge}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Chat Bubbles (pop in after tab switch: question, then reply 1s later) */}
            <div
              key={`chat-${activeOrbitTab.id}`}
              className="absolute bottom-0 inset-x-0 z-[3] flex flex-col gap-2.5 px-1 sm:px-0 pointer-events-none"
              style={{ fontFamily: "var(--ds-font-display)" }}
            >
              {/* Question Bubble (Right-aligned) */}
              <div className="nsue-bubble-question relative self-end max-w-[280px] sm:max-w-[315px] rounded-[12px] bg-[#ffffff] border border-black/8 shadow-[0_2px_10px_rgba(0,0,0,0.06)] px-4 py-3 text-[13px] sm:text-[14px] leading-[1.35] text-[#191918]">
                {/* Original Student Avatar */}
                <div className="absolute -top-3.5 -right-2.5 w-7 h-7 sm:w-9 sm:h-9 rounded-full bg-[#e6f3fe] border border-black/10 shadow-xs flex items-center justify-center overflow-hidden">
                  <svg viewBox="0 0 32 32" className="w-full h-full" aria-hidden="true">
                    <circle cx="16" cy="16" r="16" fill="#0075de" />
                    <circle cx="16" cy="12" r="5" fill="#ffffff" />
                    <path d="M7.5 27c1.8-4.2 5-6.2 8.5-6.2s6.7 2 8.5 6.2" fill="#ffffff" />
                  </svg>
                </div>
                <p className="m-0">{activeOrbitTab.question}</p>
              </div>

              {/* Reply Bubble (Left-aligned, 1s after question) */}
              <div className="nsue-bubble-reply relative self-start max-w-[295px] sm:max-w-[340px] rounded-[12px] bg-[#ffffff] border border-black/8 shadow-[0_2px_10px_rgba(0,0,0,0.06)] px-4 py-3 text-[13px] sm:text-[14px] leading-[1.35] text-[#191918]">
                {/* Original NSUE Helper Avatar */}
                <div className="absolute -top-3.5 -left-2.5 w-7 h-7 sm:w-9 sm:h-9 rounded-full bg-[#191918] border border-black/10 shadow-xs flex items-center justify-center overflow-hidden">
                  <svg viewBox="0 0 32 32" className="w-full h-full" aria-hidden="true">
                    <circle cx="16" cy="16" r="16" fill="#191918" />
                    <path d="M16 7l8 4-8 4-8-4 8-4z" fill="#ffffff" />
                    <path d="M11 14v4.5c2.2 2.2 7.8 2.2 10 0V14" stroke="#ffffff" strokeWidth="1.8" fill="none" />
                  </svg>
                </div>
                <p className="m-0">{activeOrbitTab.reply}</p>
              </div>
            </div>
          </div>

          {/* Pause / Resume Control */}
          <button
            type="button"
            aria-label={orbitPaused ? "Resume animation" : "Pause animation"}
            title={orbitPaused ? "Resume animation" : "Pause animation"}
            onClick={() => setOrbitPaused((p) => !p)}
            className="absolute bottom-3 right-3 z-[4] w-8 h-8 rounded-full bg-[#ffffff] border border-black/10 text-[#191918] text-[11px] flex items-center justify-center cursor-pointer shadow-xs hover:bg-[#f6f5f4] transition-colors"
          >
            {orbitPaused ? "▶" : "❚❚"}
          </button>
        </div>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <h3 className="m-0 text-[16px] font-medium leading-[24px] text-[var(--ds-text-subhead)]">
              Bring all our students together
            </h3>
            <p className="mt-1.5 mb-0 text-[16px] leading-[24px] text-[var(--ds-text-muted)]">
              With news, events, welfare, and academics together, our freshers and finalists stay on the same page.
            </p>
          </div>
          <div>
            <h3 className="m-0 text-[16px] font-medium leading-[24px] text-[var(--ds-text-subhead)]">
              Make every fresher stronger
            </h3>
            <p className="mt-1.5 mb-0 text-[16px] leading-[24px] text-[var(--ds-text-muted)]">
              Cairo, Alexandria, Mansoura... we all share your journey. Switch schools without starting over.
            </p>
          </div>
          <div>
            <h3 className="m-0 text-[16px] font-medium leading-[24px] text-[var(--ds-text-subhead)]">
              Your giving, real impact
            </h3>
            <p className="mt-1.5 mb-0 text-[16px] leading-[24px] text-[var(--ds-text-muted)]">
              With NSUE donations, you choose which students and causes you can help. All while seeing where every single gift goes.
            </p>
          </div>
        </div>
      </section>

      {/* SECTION 3: All your community, in one place */}
      <section className="mx-auto max-w-[1252px] px-5 pt-[80px] md:pt-[160px]">
        <h2
          className="m-0"
          style={{
            fontFamily: "var(--ds-font-display)",
            fontSize: "var(--ds-h2-size)",
            lineHeight: "var(--ds-h2-lh)",
            fontWeight: "var(--ds-h2-weight)",
          }}
        >
          All your community, in one place.
        </h2>

        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <h3 className="m-0 text-[16px] font-medium leading-[24px] text-[var(--ds-text-subhead)]">
              Learn from those before
            </h3>
            <p className="mt-1.5 mb-0 text-[16px] leading-[24px] text-[var(--ds-text-muted)]">
              Never wonder where to start. Your seniors&apos; experience is just one message away.
            </p>
          </div>
          <div>
            <h3 className="m-0 text-[16px] font-medium leading-[24px] text-[var(--ds-text-subhead)]">
              Ask for help once
            </h3>
            <p className="mt-1.5 mb-0 text-[16px] leading-[24px] text-[var(--ds-text-muted)]">
              Stop repeating your story to everyone and let the union guide you from there.
            </p>
          </div>
          <div>
            <h3 className="m-0 text-[16px] font-medium leading-[24px] text-[var(--ds-text-subhead)]">
              No one gets missed
            </h3>
            <p className="mt-1.5 mb-0 text-[16px] leading-[24px] text-[var(--ds-text-muted)]">
              Three students need the same help in three different cities. Now we can act.
            </p>
          </div>
        </div>

        {/* 3-Zone Community Hub Diagram */}
        <div
          className={`relative mt-12 pb-12 ${brainPaused ? "nsue-hub-paused" : ""}`}
          style={{ fontFamily: "var(--ds-font-display)" }}
        >
          {/* MEDIUM & DESKTOP (>= 840px): Proportional 1212px side-by-side stage */}
          <div className="hidden min-[840px]:block nsue-hub-desktop-wrap">
            <div className="nsue-hub-desktop-stage flex items-start justify-between">
              {/* Left Cards + "and many more" */}
              <div className="w-[270px] shrink-0">
                <div className="space-y-[12px]">
                  {COMMUNITY_SOURCES.map((src) => (
                    <div
                      key={src.name}
                      className="h-[64px] flex items-center justify-between px-3.5 rounded-[12px] border border-black/10 bg-[#ffffff] shadow-[0_0.7px_1.462px_rgba(0,0,0,0.016),0_3px_9px_rgba(0,0,0,0.03)]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-[8px] bg-[#f9f9f8] border border-black/6 flex items-center justify-center shrink-0">
                          {src.icon ? (
                            <BrandMaskIcon src={src.icon} color={src.color} label={src.name} className="w-[18px] h-[18px]" />
                          ) : (
                            <svg
                              viewBox="0 0 24 24"
                              fill={src.color}
                              className="w-[18px] h-[18px]"
                              aria-label="Donations"
                            >
                              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                            </svg>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-[14px] font-medium leading-[1.2] text-[#000000] truncate">
                            {src.name}
                          </div>
                          <div className="text-[12px] leading-[1.3] text-[#78736f] truncate mt-0.5">
                            {src.label}
                          </div>
                        </div>
                      </div>
                      <span
                        aria-hidden="true"
                        className="w-[18px] h-[18px] rounded-full bg-[#1aae39] text-[#ffffff] flex items-center justify-center shrink-0 ml-2"
                      >
                        <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M2.5 6.2L5 8.7L9.5 3.5" />
                        </svg>
                      </span>
                    </div>
                  ))}
                </div>

                {/* Row of small icons + "and many more" */}
                <div className="mt-4 flex items-center gap-2 text-[12px] text-[#78736f]">
                  <div className="flex items-center">
                    {MORE_ICONS.map((m) => (
                      <span
                        key={m.label}
                        className="-mr-1.5 last:mr-0 w-[22px] h-[22px] rounded-[6px] bg-[#ffffff] border border-black/10 shadow-2xs flex items-center justify-center"
                      >
                        <BrandMaskIcon src={m.src} color={m.color} label={m.label} className="w-[12px] h-[12px]" />
                      </span>
                    ))}
                  </div>
                  <span className="whitespace-nowrap">and many more</span>
                </div>
              </div>

              {/* Center Connector Lines + Moving Dots + NSUE Circle */}
              <div className="relative flex items-center justify-center w-[260px] h-[368px] shrink-0">
                <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
                  <svg viewBox="0 0 260 368" className="w-full h-full overflow-visible">
                    {HUB_INCOMING_PATHS.map((p, i) => (
                      <path
                        key={`in-${i}`}
                        d={p.d}
                        fill="none"
                        stroke="rgba(0,0,0,0.16)"
                        strokeWidth="1.2"
                        strokeDasharray="2 4"
                      />
                    ))}
                    {HUB_OUTGOING_PATHS.map((p, i) => (
                      <path
                        key={`out-${i}`}
                        d={p.d}
                        fill="none"
                        stroke="rgba(0,0,0,0.16)"
                        strokeWidth="1.2"
                        strokeDasharray="2 4"
                      />
                    ))}
                  </svg>

                  {HUB_INCOMING_PATHS.map((p, i) => (
                    <span
                      key={`dot-in-${i}`}
                      className="nsue-hub-dot"
                      style={{
                        backgroundColor: p.color,
                        offsetPath: `path("${p.d}")`,
                        animationDelay: p.delay,
                      }}
                    />
                  ))}
                  {HUB_OUTGOING_PATHS.map((p, i) => (
                    <span
                      key={`dot-out-${i}`}
                      className="nsue-hub-dot"
                      style={{
                        backgroundColor: p.color,
                        offsetPath: `path("${p.d}")`,
                        animationDelay: p.delay,
                      }}
                    />
                  ))}
                </div>

                {/* Center NSUE Logo inside thin circle */}
                <div className="nsue-logo-tilt relative z-[2] w-[104px] h-[104px] rounded-full bg-[#ffffff] border-[1.5px] border-[#008751] shadow-[0_0_0_12px_rgba(255,255,255,0.92)] flex items-center justify-center">
                  <img
                    src="/assets/website/nsue-logo.png"
                    alt="NSUE"
                    width={74}
                    height={74}
                    loading="lazy"
                    decoding="async"
                    className="w-[74px] h-[74px] object-contain"
                  />
                </div>
              </div>

              {/* Right Panel: NSUE Hub */}
              <div className="flex-1 min-w-0 rounded-[16px] border border-black/10 bg-[#ffffff] shadow-[0_0.7px_1.462px_rgba(0,0,0,0.016),0_3px_9px_rgba(0,0,0,0.03)] p-8 min-h-[368px] flex flex-col justify-between">
                <div className="text-[28px] font-semibold tracking-[-0.02em] leading-[1.2] text-[#000000]">
                  NSUE Hub
                </div>

                <div className="mt-6 grid grid-cols-2 gap-x-8 gap-y-6">
                  {NSUE_HUB_BLOCKS.map((block) => (
                    <div key={block.title}>
                      <div className="text-[18px] font-semibold tracking-[-0.01em] text-[#494744]">
                        {block.title}
                      </div>
                      <div className="mt-3 flex gap-4">
                        <div className="flex-1 min-w-0">
                          <div className={`w-7 h-7 rounded-[6px] ${block.iconBg} ${block.iconColor} flex items-center justify-center`}>
                            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                              <rect x="2.5" y="2.5" width="11" height="11" rx="2" />
                              <path d="M5.5 6h5M5.5 8.5h5M5.5 11h3" />
                            </svg>
                          </div>
                          <div className="mt-2.5 space-y-2">
                            {block.barsA.map((w, idx) => (
                              <span key={idx} className={`block h-[7px] rounded-full bg-[#efeeee] ${w}`} />
                            ))}
                          </div>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className={`w-7 h-7 rounded-[6px] ${block.iconBg} ${block.iconColor} flex items-center justify-center`}>
                            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                              <circle cx="8" cy="8" r="5" />
                              <path d="M8 5.5v2.8l1.8 1.2" />
                            </svg>
                          </div>
                          <div className="mt-2.5 space-y-2">
                            {block.barsB.map((w, idx) => (
                              <span key={idx} className={`block h-[7px] rounded-full bg-[#efeeee] ${w}`} />
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* NARROW SCREENS (< 840px): Stacked 3-card rotating deck -> logo -> 2-col faded Hub */}
          <div className="block min-[840px]:hidden">
            {/* 1. Stacked 3-Card Rotating Deck */}
            <div className="nsue-deck-grid">
              {COMMUNITY_SOURCES.map((src, idx) => {
                const len = COMMUNITY_SOURCES.length;
                const rel = (idx - deckFrontIdx + len) % len;
                let stateClass = "nsue-deck-hidden";
                if (idx === deckLeavingIdx) stateClass = "nsue-deck-leaving";
                else if (rel === 0) stateClass = "nsue-deck-front";
                else if (rel === 1) stateClass = "nsue-deck-middle";
                else if (rel === 2) stateClass = "nsue-deck-back";

                return (
                  <div
                    key={src.name}
                    className={`nsue-deck-card ${stateClass} h-[66px] flex items-center justify-between px-3.5 rounded-[12px] border border-black/10 bg-[#ffffff] shadow-[0_0.7px_1.462px_rgba(0,0,0,0.016),0_3px_9px_rgba(0,0,0,0.03)]`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-[8px] bg-[#f9f9f8] border border-black/6 flex items-center justify-center shrink-0">
                        {src.icon ? (
                          <BrandMaskIcon src={src.icon} color={src.color} label={src.name} className="w-[20px] h-[20px]" />
                        ) : (
                          <svg viewBox="0 0 24 24" fill={src.color} className="w-[20px] h-[20px]" aria-label="Donations">
                            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                          </svg>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-[14px] font-medium leading-[1.2] text-[#000000] truncate">
                          {src.name}
                        </div>
                        <div className="text-[12px] leading-[1.3] text-[#78736f] truncate mt-0.5">
                          {src.label}
                        </div>
                      </div>
                    </div>
                    <span
                      aria-hidden="true"
                      className="w-[18px] h-[18px] rounded-full bg-[#1aae39] text-[#ffffff] flex items-center justify-center shrink-0 ml-2"
                    >
                      <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M2.5 6.2L5 8.7L9.5 3.5" />
                      </svg>
                    </span>
                  </div>
                );
              })}
            </div>

            {/* 2. Top Fanning Lines (Cards -> Logo) */}
            <div className="relative mx-auto w-[344px] max-w-full h-[64px] pointer-events-none" aria-hidden="true">
              <svg viewBox="0 0 344 64" className="w-full h-full overflow-visible">
                {STACKED_INCOMING_PATHS.map((p, i) => (
                  <path
                    key={`s-in-${i}`}
                    d={p.d}
                    fill="none"
                    stroke="rgba(0,0,0,0.16)"
                    strokeWidth="1.2"
                    strokeDasharray="2 4"
                  />
                ))}
              </svg>
              {STACKED_INCOMING_PATHS.map((p, i) => (
                <span
                  key={`s-dot-in-${i}`}
                  className="nsue-hub-dot"
                  style={{
                    backgroundColor: p.color,
                    offsetPath: `path("${p.d}")`,
                    animationDelay: p.delay,
                  }}
                />
              ))}
            </div>

            {/* Center NSUE Logo Circle (72px) */}
            <div className="relative z-[2] mx-auto w-[72px] h-[72px] nsue-logo-tilt rounded-full bg-[#ffffff] border-[1.5px] border-[#008751] flex items-center justify-center">
              <img
                src="/assets/website/nsue-logo.png"
                alt="NSUE"
                width={52}
                height={52}
                loading="lazy"
                decoding="async"
                className="w-[52px] h-[52px] object-contain"
              />
            </div>

            {/* Bottom Fanning Lines (Logo -> NSUE Hub) */}
            <div className="relative mx-auto w-[344px] max-w-full h-[64px] pointer-events-none" aria-hidden="true">
              <svg viewBox="0 0 344 64" className="w-full h-full overflow-visible">
                {STACKED_OUTGOING_PATHS.map((p, i) => (
                  <path
                    key={`s-out-${i}`}
                    d={p.d}
                    fill="none"
                    stroke="rgba(0,0,0,0.16)"
                    strokeWidth="1.2"
                    strokeDasharray="2 4"
                  />
                ))}
              </svg>
              {STACKED_OUTGOING_PATHS.map((p, i) => (
                <span
                  key={`s-dot-out-${i}`}
                  className="nsue-hub-dot"
                  style={{
                    backgroundColor: p.color,
                    offsetPath: `path("${p.d}")`,
                    animationDelay: p.delay,
                  }}
                />
              ))}
            </div>

            {/* 3. NSUE Hub (2 columns: Academic Support & Welfare, bottom faded) */}
            <div className="nsue-hub-mobile-fade rounded-[14px] border border-black/10 bg-[#ffffff] shadow-[0_0.7px_1.462px_rgba(0,0,0,0.016),0_3px_9px_rgba(0,0,0,0.03)] p-5">
              <div className="text-[22px] font-semibold tracking-[-0.02em] leading-[1.2] text-[#000000]">
                NSUE Hub
              </div>
              <div className="mt-4 grid grid-cols-2 gap-4">
                {NSUE_HUB_BLOCKS.slice(0, 2).map((block) => (
                  <div key={block.title}>
                    <div className="text-[14px] font-semibold tracking-[-0.01em] text-[#494744]">
                      {block.title}
                    </div>
                    <div className="mt-2.5 flex gap-3">
                      <div className="flex-1 min-w-0">
                        <div className={`w-6 h-6 rounded-[5px] ${block.iconBg} ${block.iconColor} flex items-center justify-center`}>
                          <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                            <rect x="2.5" y="2.5" width="11" height="11" rx="2" />
                            <path d="M5.5 6h5M5.5 8.5h5M5.5 11h3" />
                          </svg>
                        </div>
                        <div className="mt-2 space-y-1.5">
                          {block.barsA.map((w, idx) => (
                            <span key={idx} className={`block h-[6px] rounded-full bg-[#efeeee] ${w}`} />
                          ))}
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className={`w-6 h-6 rounded-[5px] ${block.iconBg} ${block.iconColor} flex items-center justify-center`}>
                          <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                            <circle cx="8" cy="8" r="5" />
                            <path d="M8 5.5v2.8l1.8 1.2" />
                          </svg>
                        </div>
                        <div className="mt-2 space-y-1.5">
                          {block.barsB.map((w, idx) => (
                            <span key={idx} className={`block h-[6px] rounded-full bg-[#efeeee] ${w}`} />
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Pause / Resume Control Bottom Right */}
          <button
            type="button"
            aria-label={brainPaused ? "Resume animation" : "Pause animation"}
            title={brainPaused ? "Resume animation" : "Pause animation"}
            onClick={() => setBrainPaused((p) => !p)}
            className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-[#ffffff] border border-black/10 text-[#191918] text-[11px] flex items-center justify-center cursor-pointer shadow-xs hover:bg-[#f6f5f4] transition-colors"
          >
            {brainPaused ? "▶" : "❚❚"}
          </button>
        </div>
      </section>

      {/* SECTION 4: The moments our students already made together */}
      <section id="customers" className="w-full pt-[80px] md:pt-[180px]">
        <div className="mx-auto w-full px-[clamp(20px,4.74vw,90px)] flex flex-col md:flex-row md:items-center justify-between gap-6 md:gap-8">
          <h2
            className="m-0 min-w-0 text-[rgba(0,0,0,0.95)] leading-[1.05]"
            style={{
              fontFamily: "var(--ds-font-display)",
              fontSize: "clamp(32px, 3.6vw, 68px)",
              fontWeight: 600,
              letterSpacing: "-0.025em",
            }}
          >
            The moments our students already made together.
          </h2>
          <Link
            href="/events"
            className="self-start md:self-auto shrink-0 inline-flex items-center justify-center h-[48px] md:h-[61px] min-w-[176px] md:min-w-[208px] px-6 md:px-8 rounded-full bg-[#000000] !text-[#ffffff] hover:bg-[#242424] text-[17px] md:text-[22px] font-semibold leading-[1.2] whitespace-nowrap select-none transition-colors duration-150"
            style={{ fontFamily: "var(--ds-font-display)", color: "#ffffff" }}
          >
            See all events
          </Link>
        </div>

        <div className="mt-[32px] md:mt-[55px]">
          <div
            ref={carouselRef}
            onScroll={updateCarouselArrows}
            className="nsue-coverflow-viewport"
            style={{ fontFamily: "var(--ds-font-display)" }}
          >
          <ul className="nsue-coverflow-track">
            {NSUE_EVENTS.map((ev) => (
              <li key={ev.id} className="nsue-coverflow-slide">
                <article
                  className="nsue-coverflow-card text-white"
                  style={{
                    background: ev.gradient,
                  }}
                >
                  <div className="col-start-1 row-start-1 flex flex-col justify-between pt-5 px-5 pb-0 min-h-0">
                    {/* Card Top Header */}
                    <div className="pr-[105px] sm:pr-[145px]">
                      <h3 className="m-0 text-[19px] sm:text-[22px] font-bold tracking-[-0.02em] leading-[1.15] text-white">
                        {ev.title}
                      </h3>
                      <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                            ev.status === "Upcoming"
                              ? "bg-white text-[#191918]"
                              : "bg-white/20 text-white"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              ev.status === "Upcoming" ? "bg-[#1aae39]" : "bg-white/80"
                            }`}
                          />
                          {ev.status}
                        </span>
                      </div>
                    </div>

                    {/* Inner Real-Life Event Photo */}
                    <div className="mt-4 flex-1 min-h-0 rounded-t-[12px] bg-[#191918] shadow-xl border border-black/15 border-b-0 overflow-hidden">
                      <img
                        src={ev.photoUrl}
                        alt={ev.title}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover object-center block"
                      />
                    </div>
                  </div>
                </article>
              </li>
            ))}
          </ul>
          </div>
        </div>

        <div className="mx-auto max-w-[1252px] px-5 mt-5 flex justify-end gap-2">
          <button
            type="button"
            aria-label="Previous event"
            disabled={!canScrollPrev}
            onClick={() => scrollCarousel(-1)}
            className="w-10 h-10 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)] text-[var(--ds-text-primary)] disabled:opacity-35 cursor-pointer disabled:cursor-default hover:bg-[var(--ds-bg-hover)] transition-colors flex items-center justify-center"
          >
            ←
          </button>
          <button
            type="button"
            aria-label="Next event"
            disabled={!canScrollNext}
            onClick={() => scrollCarousel(1)}
            className="w-10 h-10 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)] text-[var(--ds-text-primary)] disabled:opacity-35 cursor-pointer disabled:cursor-default hover:bg-[var(--ds-bg-hover)] transition-colors flex items-center justify-center"
          >
            →
          </button>
        </div>
      </section>

      {/* SECTION 5: Join the union that has your back */}
      <section className="mx-auto max-w-[1252px] px-5 sm:px-8 pt-[80px] md:pt-[150px] pb-[80px] md:pb-[160px] text-center flex flex-col items-center">
        <h2
          className="m-0 mb-[32px] max-w-[1204px] text-[rgba(0,0,0,0.95)] text-[40px] min-[600px]:text-[80px] font-semibold min-[600px]:font-medium leading-[1.0]"
          style={{
            fontFamily: "var(--ds-font-display)",
            letterSpacing: "normal",
          }}
        >
          Join the union that has
          <br className="hidden sm:inline lg:hidden" /> your back.
        </h2>
        <DualActionCtas
          primaryLabel="Get Involved today"
          secondaryLabel="Support a student"
          secondaryHref="/donate"
          heroStyle
        />
      </section>
    </div>
  );
}
