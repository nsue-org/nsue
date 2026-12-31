"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Input, Modal, Popover } from "@/components/ui";
import { DEFAULT_FOOTER_COLUMNS, getActiveSocialLinks } from "@/lib/public/site-data";
import { SocialIcon } from "./SocialIcons";
import { usePublicSite } from "./PublicSiteContext";

const LOCALES = [
  "English (US)",
  "Bahasa Indonesia",
  "Dansk",
  "Deutsch",
  "English (UK)",
  "Español (España)",
  "Español (Latinoamérica)",
  "Français (France)",
  "Italiano",
  "Nederlands",
  "Norsk",
  "Português (Brasil)",
  "Suomi",
  "Svenska",
  "Tiếng Việt",
  "עברית",
  "العربية",
  "ภาษาไทย",
  "한국어",
  "日本語",
  "简体中文",
  "繁體中文",
];

const FOOTER_COLUMNS = [
  {
    title: "Union",
    links: [
      { label: "Home", href: "/" },
      { label: "Get Help", href: "/#how-to" },
      { label: "Community", href: "/#how-to" },
      { label: "Events", href: "/events" },
      { label: "Donate", href: "/donate" },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "Welfare", href: "/#how-to" },
      { label: "Academics", href: "/#how-to" },
      { label: "Student Portal", href: "/workspace" },
    ],
  },
  {
    title: "About",
    links: [
      { label: "About NSUE", href: "/" },
      { label: "Our Chapters", href: "/#how-to" },
      { label: "Past Moments", href: "/#customers" },
    ],
  },
  {
    title: "Get involved",
    links: [
      { label: "Get Involved", href: "/workspace" },
      { label: "Support a student", href: "/donate" },
      { label: "Give in kind", href: "/donate#where-gift-goes" },
    ],
  },
];

export function PublicFooter({ minimal = false }: { minimal?: boolean } = {}) {
  const { navigation } = usePublicSite();
  const [langOpen, setLangOpen] = useState(false);
  const [selectedLocale, setSelectedLocale] = useState("English (US)");
  const [localeQuery, setLocaleQuery] = useState("");
  const [cookieOpen, setCookieOpen] = useState(false);
  const footerColumns =
    Array.isArray(navigation.footer_columns) && navigation.footer_columns.length > 0
      ? navigation.footer_columns
      : DEFAULT_FOOTER_COLUMNS;
  const socialLinks = useMemo(
    () => getActiveSocialLinks(navigation.contact_info),
    [navigation.contact_info]
  );

  const filteredLocales = useMemo(
    () =>
      LOCALES.filter((l) =>
        l.toLowerCase().includes(localeQuery.trim().toLowerCase())
      ),
    [localeQuery]
  );

  return (
    <footer
      role="contentinfo"
      className="w-full bg-[var(--ds-bg-canvas)] text-[var(--ds-text-primary)] pt-[80px] pb-[24px] px-5 md:px-10"
    >
      <div className="mx-auto max-w-[1252px]">
        <div className="grid grid-cols-1 min-[840px]:grid-cols-[minmax(220px,360px)_1fr] gap-12">
          {/* Brand + McLuhan Quote (quote hidden <= 768px per reference observation) */}
          <div className="flex flex-col justify-between gap-10">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-[20px] font-bold tracking-tight"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/assets/website/nsue-logo.png"
                alt="NSUE"
                width={32}
                height={32}
                className="object-contain"
              />
              <span>NSUE</span>
            </Link>

            <div className="flex flex-col gap-5">
              {socialLinks.length > 0 ? (
                <div
                  className="flex flex-wrap items-center gap-2"
                  aria-label="NSUE social media links"
                >
                  {socialLinks.map((social) => (
                    <a
                      key={social.key}
                      href={social.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`NSUE on ${social.label} (${social.handle})`}
                      title={`${social.label}: ${social.handle}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--ds-text-muted)] transition-colors hover:bg-[var(--ds-bg-hover)] hover:text-[var(--ds-text-primary)]"
                    >
                      <SocialIcon platform={social.key} size={16} />
                    </a>
                  ))}
                </div>
              ) : null}

              <div className="hidden min-[840px]:block">
                <p
                  className="text-[15px] leading-[22px] text-[var(--ds-text-primary)] m-0"
                  style={{ fontFamily: "var(--ds-font-serif)" }}
                >
                  “We rise by lifting each other.”
                </p>
              </div>
            </div>
          </div>

          {/* 4-Column Footer Navigation */}
          <nav
            aria-label="Footer"
            className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-10"
          >
            {footerColumns.map((col) => (
              <div key={col.title}>
                <div className="text-[13px] font-medium text-[var(--ds-text-muted)] mb-2.5">
                  {col.title}
                </div>
                <ul className="list-none p-0 m-0 space-y-2">
                  {col.links
                    .filter((link) => !(minimal && link.label === "Student Portal"))
                    .map((link) => (
                    <li key={link.label}>
                      <Link
                        href={link.href}
                        className="text-[14px] leading-[20px] text-[var(--ds-text-primary)] hover:underline"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        {/* Bottom Utility Row */}
        <div className="mt-14 pt-4 flex flex-wrap items-center justify-between gap-4 text-[13px] text-[var(--ds-text-muted)]">
          <div className="flex flex-wrap items-center gap-6">
            <span>© 2026 NSUE</span>
            <Link
              href="/sitemap"
              className="hover:text-[var(--ds-text-primary)] text-[13px] text-inherit"
            >
              Sitemap
            </Link>
            {!minimal ? (
              <button
                type="button"
                onClick={() => setCookieOpen(true)}
                className="hover:text-[var(--ds-text-primary)] cursor-pointer bg-transparent border-0 p-0 text-[13px] text-inherit"
              >
                Cookie settings
              </button>
            ) : null}
          </div>

          {!minimal ? (
            <Popover
            open={langOpen}
            onOpenChange={setLangOpen}
            align="right"
            placement="top"
            panelClassName="w-[240px] p-2"
            trigger={
              <button
                type="button"
                aria-haspopup="dialog"
                aria-expanded={langOpen}
                onClick={() => setLangOpen((v) => !v)}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)] text-[13px] font-medium text-[var(--ds-text-primary)] cursor-pointer hover:bg-[var(--ds-bg-hover)]"
              >
                <span aria-hidden="true">🌐</span>
                <span>{selectedLocale}</span>
                <span aria-hidden="true" className="text-[10px]">
                  {langOpen ? "▴" : "▾"}
                </span>
              </button>
            }
          >
            <div className="mb-2">
              <Input
                placeholder="Search"
                value={localeQuery}
                onChange={(e) => setLocaleQuery(e.target.value)}
                aria-label="Search language"
              />
            </div>
            <ul
              role="listbox"
              className="max-h-[240px] overflow-y-auto list-none p-0 m-0 space-y-0.5"
            >
              {filteredLocales.map((loc) => {
                const active = loc === selectedLocale;
                return (
                  <li key={loc}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={active}
                      onClick={() => {
                        setSelectedLocale(loc);
                        setLangOpen(false);
                      }}
                      className={`flex items-center justify-between w-full px-2.5 py-1.5 rounded-[6px] text-left text-[13px] cursor-pointer hover:bg-[var(--ds-bg-hover)] ${
                        active ? "bg-[var(--ds-bg-secondary)] font-medium" : ""
                      }`}
                    >
                      <span>{loc}</span>
                      {active ? <span aria-hidden="true">✓</span> : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          </Popover>
          ) : null}
        </div>
      </div>

      <Modal
        open={cookieOpen}
        onClose={() => setCookieOpen(false)}
        title="Cookie settings"
      >
        <p className="text-[14px] leading-[21px] text-[var(--ds-text-muted)] m-0 mb-3">
          Essential preferences are active to support layout and theme isolation.
        </p>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setCookieOpen(false)}
            className="px-4 py-1.5 rounded-[6px] bg-[var(--ds-btn-primary-bg)] text-[var(--ds-btn-primary-fg)] text-[14px] font-medium cursor-pointer"
          >
            Save preferences
          </button>
        </div>
      </Modal>
    </footer>
  );
}
