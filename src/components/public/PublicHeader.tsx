"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Popover, getButtonClasses } from "@/components/ui";
import {
  DEFAULT_HEADER_LINKS,
  DEFAULT_RESOURCES_GROUPS,
} from "@/lib/public/site-data";
import { usePublicSite } from "./PublicSiteContext";

function NsueMark() {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/assets/website/nsue-logo.png"
      alt="NSUE"
      width={36}
      height={36}
      className="shrink-0 w-[34px] h-[34px] object-contain"
    />
  );
}

export function PublicHeader() {
  const [scrolled, setScrolled] = useState(false);
  const [resourcesOpen, setResourcesOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileResOpen, setMobileResOpen] = useState(false);

  const { navigation } = usePublicSite();
  const headerLinks =
    Array.isArray(navigation.header_links) && navigation.header_links.length > 0
      ? navigation.header_links
      : DEFAULT_HEADER_LINKS;
  const resourcesGroups = navigation.resources_groups?.unionFor
    ? navigation.resources_groups
    : DEFAULT_RESOURCES_GROUPS;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  const enabledLinks = headerLinks.filter((l) => l.enabled);
  const leftLinks = enabledLinks.slice(0, 3);
  const rightLinks = enabledLinks.slice(3);

  return (
    <header
      className={`sticky top-0 z-40 w-full h-[64px] bg-[var(--ds-bg-canvas)] text-[rgba(0,0,0,0.95)] transition-shadow duration-150 ${
        scrolled ? "border-b border-[var(--ds-border-hairline)]" : ""
      }`}
      style={{ fontFamily: "var(--ds-font-display)" }}
    >
      <nav
        aria-label="Main navigation"
        className="mx-auto max-w-[1252px] h-full px-5 xl:px-0 flex items-center justify-between"
      >
        {/* Left Navigation Group (Desktop >= 1080px) */}
        <div className="nsue-nav-desktop flex items-center gap-4 flex-1">
          {leftLinks.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className="inline-flex items-center h-[44px] px-2 py-0.5 rounded-[9999.01px] text-[14px] font-[420] leading-[20px] hover:bg-[var(--ds-bg-hover)] transition-colors whitespace-nowrap"
            >
              {item.label}
            </Link>
          ))}

          <Popover
            open={resourcesOpen}
            onOpenChange={setResourcesOpen}
            align="left"
            panelClassName="w-[680px] p-6"
            trigger={
              <button
                type="button"
                aria-expanded={resourcesOpen}
                onClick={() => setResourcesOpen((v) => !v)}
                className={`inline-flex items-center gap-2 h-[44px] px-2 py-0.5 rounded-[9999.01px] text-[14px] font-[420] leading-[20px] cursor-pointer transition-colors whitespace-nowrap ${
                  resourcesOpen
                    ? "bg-[var(--ds-bg-secondary)]"
                    : "hover:bg-[var(--ds-bg-hover)]"
                }`}
              >
                <span>Resources</span>
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className={`transition-transform duration-150 ${
                    resourcesOpen ? "rotate-180" : ""
                  }`}
                >
                  <path d="M4 6l4 4 4-4" />
                </svg>
              </button>
            }
          >
            <div className="grid grid-cols-3 gap-6">
              <div>
                <div className="text-[12px] font-medium text-[var(--ds-text-muted)] mb-2.5">
                  Union for
                </div>
                <ul className="space-y-2 list-none p-0 m-0">
                  {resourcesGroups.unionFor.map((item) => (
                    <li key={item.label}>
                      <Link
                        href={item.href}
                        onClick={() => setResourcesOpen(false)}
                        className="text-[17px] font-semibold text-[var(--ds-text-primary)] hover:opacity-75"
                      >
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="text-[12px] font-medium text-[var(--ds-text-muted)] mb-2.5">
                  Discover
                </div>
                <ul className="space-y-1.5 list-none p-0 m-0">
                  {resourcesGroups.discover.map((item) => (
                    <li key={item.label}>
                      <Link
                        href={item.href}
                        onClick={() => setResourcesOpen(false)}
                        className="text-[14px] text-[var(--ds-text-primary)] hover:opacity-75"
                      >
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="text-[12px] font-medium text-[var(--ds-text-muted)] mb-2.5">
                  Learn
                </div>
                <ul className="space-y-1.5 list-none p-0 m-0">
                  {resourcesGroups.learn.map((item) => (
                    <li key={item.label}>
                      <Link
                        href={item.href}
                        onClick={() => setResourcesOpen(false)}
                        className="text-[14px] text-[var(--ds-text-primary)] hover:opacity-75"
                      >
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="mt-5 pt-4 border-t border-[var(--ds-border-hairline)] flex items-center justify-between text-[13px]">
              <Link
                href="/news"
                onClick={() => setResourcesOpen(false)}
                className="hover:underline"
              >
                Latest union updates &amp; releases. <strong>See what’s new →</strong>
              </Link>
              <Link
                href="/workspace/login"
                onClick={() => setResourcesOpen(false)}
                className="hover:underline"
              >
                Open <strong>NSUE Executive Workspace →</strong>
              </Link>
            </div>
          </Popover>
        </div>

        {/* Center Brand Logo */}
        <Link
          href="/"
          aria-label="NSUE homepage"
          className="inline-flex items-center justify-center p-1.5 rounded-full hover:bg-[var(--ds-bg-hover)] transition-colors"
        >
          <NsueMark />
        </Link>

        {/* Right Actions (Desktop >= 1080px) */}
        <div className="nsue-nav-desktop flex items-center justify-end flex-1">
          {rightLinks.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className="inline-flex items-center h-[44px] px-2 py-0.5 rounded-[9999.01px] text-[14px] font-[420] leading-[20px] hover:bg-[var(--ds-bg-hover)] transition-colors whitespace-nowrap mr-3"
            >
              {item.label}
            </Link>
          ))}
          <Link
            href="/events"
            className="inline-flex items-center justify-center h-[32px] px-3 py-1 rounded-[9999.01px] bg-[#ffffff] text-[#006837] border border-[#008751]/30 hover:bg-[#eef6f1] text-[14px] font-medium leading-[20px] whitespace-nowrap select-none transition-colors duration-150"
          >
            Get Involved
          </Link>
        </div>

        {/* Mobile / Tablet Compact Controls (<= 1079px) */}
        <div className="nsue-nav-mobile flex items-center gap-2">
          <Link
            href="/events"
            className="inline-flex items-center justify-center h-[32px] px-[11px] py-[3px] rounded-[9999.01px] bg-[#ffffff] text-[#006837] border border-[#008751]/30 hover:bg-[#eef6f1] text-[14px] font-medium leading-[20px] whitespace-nowrap select-none transition-colors duration-150"
          >
            Get Involved
          </Link>
          <button
            type="button"
            aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((v) => !v)}
            className="inline-flex items-center justify-center w-9 h-9 rounded-full hover:bg-[var(--ds-bg-hover)] cursor-pointer"
          >
            {mobileOpen ? (
              <span aria-hidden="true" className="text-[20px] leading-none">
                ×
              </span>
            ) : (
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
                <path d="M2 4.5h14M2 9h14M2 13.5h14" />
              </svg>
            )}
          </button>
        </div>
      </nav>

      {/* Mobile Full-Height Drawer Overlay (<= 1079px) */}
      {mobileOpen ? (
        <div className="nsue-nav-mobile fixed inset-0 top-[64px] z-50 bg-[var(--ds-bg-canvas)] text-[var(--ds-text-primary)] flex flex-col justify-between overflow-y-auto px-5 py-6">
          <div className="flex flex-col gap-1">
            {enabledLinks.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="px-3 py-2.5 rounded-[8px] text-[24px] font-semibold leading-[30px] hover:bg-[var(--ds-bg-secondary)]"
              >
                {item.label}
              </Link>
            ))}
            <button
              type="button"
              aria-expanded={mobileResOpen}
              onClick={() => setMobileResOpen((v) => !v)}
              className="flex items-center justify-between px-3 py-2.5 rounded-[8px] text-[24px] font-semibold leading-[30px] text-left cursor-pointer hover:bg-[var(--ds-bg-secondary)]"
            >
              <span>Resources</span>
              <span
                aria-hidden="true"
                className={`text-[18px] transition-transform ${
                  mobileResOpen ? "rotate-180" : ""
                }`}
              >
                ▾
              </span>
            </button>
            {mobileResOpen ? (
              <div className="pl-4 py-2 space-y-4">
                <div>
                  <div className="text-[12px] text-[var(--ds-text-muted)] mb-1">
                    Union for
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {resourcesGroups.unionFor.map((i) => (
                      <Link
                        key={i.label}
                        href={i.href}
                        onClick={() => setMobileOpen(false)}
                        className="text-[16px] font-medium"
                      >
                        {i.label}
                      </Link>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-[12px] text-[var(--ds-text-muted)] mb-1">
                    Discover
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {resourcesGroups.discover.map((i) => (
                      <Link
                        key={i.label}
                        href={i.href}
                        onClick={() => setMobileOpen(false)}
                        className="text-[16px]"
                      >
                        {i.label}
                      </Link>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-[12px] text-[var(--ds-text-muted)] mb-1">
                    Learn
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {resourcesGroups.learn.map((i) => (
                      <Link
                        key={i.label}
                        href={i.href}
                        onClick={() => setMobileOpen(false)}
                        className="text-[16px]"
                      >
                        {i.label}
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          <div className="pt-4 border-t border-[var(--ds-border-hairline)] flex flex-col gap-2.5">
            <Link
              href="/donate"
              onClick={() => setMobileOpen(false)}
              className={getButtonClasses({
                variant: "primary",
                size: "lg",
                fullWidth: true,
              })}
              style={{ borderRadius: "var(--ds-btn-radius)" }}
            >
              Donate
            </Link>
            <Link
              href="/workspace/login"
              onClick={() => setMobileOpen(false)}
              className={getButtonClasses({
                variant: "secondary",
                size: "lg",
                fullWidth: true,
              })}
              style={{ borderRadius: "var(--ds-btn-radius)" }}
            >
              Executive Log in
            </Link>
          </div>
        </div>
      ) : null}
    </header>
  );
}
