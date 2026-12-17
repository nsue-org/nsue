"use client";

import React, { useEffect, useMemo, useState } from "react";
import { PublicShell } from "@/components/public/PublicShell";
import { NOTION_EVENTS_HTML } from "@/data/notion-events-html";
import { Input, Modal, useToast } from "@/components/ui";
import type { PublicPostRecord } from "@/lib/public/site-data";
import "@/styles/notion-events.css";

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getEventCtaUrl(ev: PublicPostRecord): string | null {
  const raw = (ev.cta_url || ev.external_url || "").trim();
  if (!raw) return null;
  if (/^(javascript|data|vbscript):/i.test(raw)) return null;
  if (raw.startsWith("/") || /^(https?:\/\/|mailto:)/i.test(raw)) return raw;
  return `https://${raw}`;
}

function buildUpNextCardHtml(ev: PublicPostRecord): string {
  const dateText =
    [ev.event_date, ev.location].filter(Boolean).join(" · ") || "Upcoming Event";
  const bodyText = [ev.tagline, ev.body].filter(Boolean).join(" — ");
  const imgSrc = ev.image_url || "/assets/events/nsue-orientation.svg";
  const buttonLabel = ev.cta_label?.trim() || "Register";
  const buttonUrl = getEventCtaUrl(ev);
  const actionHtml = buttonUrl
    ? `<a href="${escapeHtml(buttonUrl)}"${
        /^https?:\/\//i.test(buttonUrl)
          ? ' target="_blank" rel="noopener noreferrer"'
          : ""
      } class="nsue-register-btn cursor-pointer border-0">${escapeHtml(
        buttonLabel
      )}</a>`
    : `<button type="button" data-register-event-id="${escapeHtml(
        ev.id
      )}" class="nsue-register-btn cursor-pointer border-0">${escapeHtml(
        buttonLabel
      )}</button>`;

  return `<div class="ArnqLG_card"><div class="ArnqLG_content"><div class="ArnqLG_header"><span class="Db2fhq_semanticTypography Db2fhq_variantGlobalContext">${escapeHtml(
    dateText
  )}</span><h3 class="s4Stoa_typography SaZuHq_heading" style="--typography-font:var(--tatami-typography-sans-400-bold-font);--typography-font-sm:var(--tatami-typography-sans-500-bold-font);--typography-letter-spacing:var(--tatami-typography-sans-400-bold-letter-spacing);--typography-letter-spacing-sm:var(--tatami-typography-sans-500-bold-letter-spacing);--typography-color:var(--tatami-color-black)">${escapeHtml(
    ev.title
  )}</h3></div><p class="Db2fhq_semanticTypography Db2fhq_variantGlobalBody">${escapeHtml(
    bodyText
  )}</p>${actionHtml}</div><div class="ArnqLG_imageWrapper"><img alt="${escapeHtml(
    ev.title
  )}" loading="lazy" width="404" height="227" decoding="async" class="next-image ArnqLG_image" style="color:transparent" src="${escapeHtml(
    imgSrc
  )}"></div></div>`;
}

function buildSessionCardHtml(ev: PublicPostRecord): string {
  const durationText = ev.event_date || "Multi-week session";
  const imgSrc = ev.image_url || "/assets/events/nsue-design-class.svg";
  const buttonLabel = ev.cta_label?.trim() || "Register";
  const buttonUrl = getEventCtaUrl(ev);
  const anchorHtml = buttonUrl
    ? `<a href="${escapeHtml(buttonUrl)}"${
        /^https?:\/\//i.test(buttonUrl)
          ? ' target="_blank" rel="noopener noreferrer"'
          : ""
      } class="uD7svG_cardAnchor bg-transparent border-0 cursor-pointer" aria-label="${escapeHtml(
        buttonLabel
      )} — ${escapeHtml(ev.title)}">&nbsp;</a>`
    : `<button type="button" data-register-event-id="${escapeHtml(
        ev.id
      )}" class="uD7svG_cardAnchor bg-transparent border-0 cursor-pointer" aria-label="${escapeHtml(
        buttonLabel
      )} for ${escapeHtml(ev.title)}">&nbsp;</button>`;

  return `<div class="uD7svG_card">${anchorHtml}<div class="uD7svG_cardMedia _50BQ0W_media" style="--aspect-ratio:1.7777777777777777"><img alt="${escapeHtml(
    ev.title
  )}" loading="lazy" width="1920" height="1080" decoding="async" class="next-image" style="color:transparent" src="${escapeHtml(
    imgSrc
  )}"></div><h3 class="Db2fhq_semanticTypography Db2fhq_variantCardTitle uD7svG_cardTitle">${escapeHtml(
    ev.title
  )}</h3><p class="Db2fhq_semanticTypography Db2fhq_variantCardContext uD7svG_cardContext _50BQ0W_duration">${escapeHtml(
    durationText
  )}</p></div>`;
}

export default function EventsPage() {
  const { showToast } = useToast();
  const [events, setEvents] = useState<PublicPostRecord[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<PublicPostRecord | null>(null);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [university, setUniversity] = useState("");
  const [phone, setPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    void fetch("/api/public/posts?kind=event")
      .then((r) => r.json())
      .then((json) => {
        if (Array.isArray(json.posts)) {
          setEvents(
            (json.posts as PublicPostRecord[]).filter(
              (ev) => ev.title !== "gvuhbnjmk,l"
            )
          );
        }
      })
      .catch(() => {});
  }, []);

  const renderedHtml = useMemo(() => {
    let html = NOTION_EVENTS_HTML.replace(
      "Live sessions every week covering all the Notion basics. Want to join? Here’s when they’re happening next.",
      "Live union events, workshops, and multi-week skill sessions for Nigerian students across Egypt."
    )
      .replace(/On-demand sessions/g, "Sessions")
      .replace(
        '<div class="_1GwQ4W_container">',
        '<div class="_1GwQ4W_container" style="margin-top:72px;padding-top:48px;border-top:1px solid rgba(0,0,0,0.08)">'
      )
      .replace(/Webinars/g, "Events")
      .replace(/Webinar/g, "Event")
      .replace(/webinars/g, "events")
      .replace(/webinar/g, "event");

    const upNextEvents = events.filter((e) => e.category !== "Session");
    const sessionEvents = events.filter((e) => e.category === "Session");

    const cardListStart = html.indexOf('<div class="_1bK8pW_cardList">');
    const upNextSectionEnd = html.indexOf("</section>", cardListStart);
    if (cardListStart !== -1 && upNextSectionEnd !== -1) {
      const prefix = html.slice(0, cardListStart + '<div class="_1bK8pW_cardList">'.length);
      const suffix = "</div></div></div>" + html.slice(upNextSectionEnd);
      const cardsHtml = upNextEvents.map(buildUpNextCardHtml).join("");
      html = prefix + cardsHtml + suffix;
    }

    const gridStart = html.indexOf('<div class="_1GwQ4W_grid">');
    const gridSectionEnd = html.indexOf("</section>", gridStart);
    if (gridStart !== -1 && gridSectionEnd !== -1) {
      const prefix = html.slice(0, gridStart + '<div class="_1GwQ4W_grid">'.length);
      const sessionsHtml = sessionEvents.map(buildSessionCardHtml).join("");
      html = prefix + sessionsHtml + "</div></div></div></section></div>";
    }

    return html;
  }, [events]);

  const handleContainerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>("[data-register-event-id]");
    if (!target) return;
    const eventId = target.getAttribute("data-register-event-id");
    const found = events.find((ev) => ev.id === eventId);
    if (found) setSelectedEvent(found);
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEvent) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/public/events/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          postId: selectedEvent.id,
          fullName: fullName.trim(),
          email: email.trim(),
          university: university.trim(),
          phone: phone.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Registration failed");
      showToast(`Registered for ${selectedEvent.title}!`);
      setSelectedEvent(null);
      setFullName("");
      setEmail("");
      setUniversity("");
      setPhone("");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicShell theme="notion-neue">
      <style>{`
        .nsue-register-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          height: 36px;
          padding: 0 18px;
          margin-top: 12px;
          border-radius: 9999px;
          background-color: #008751;
          color: #ffffff !important;
          font-size: 14px;
          font-weight: 500;
          text-decoration: none !important;
          transition: background-color 150ms ease;
        }
        .nsue-register-btn:hover {
          background-color: #006b3f;
        }
      `}</style>
      <div
        onClick={handleContainerClick}
        className="mx-auto max-w-[1252px] px-5 pt-10 pb-20 overflow-x-clip bg-white [&_h1]:!font-[family-name:var(--ds-font-display)] [&_h1]:!text-[40px] md:[&_h1]:!text-[64px] [&_h1]:!leading-[1.05] [&_h1]:!font-semibold"
        style={{ fontFamily: "var(--ds-font-display)" }}
        dangerouslySetInnerHTML={{ __html: renderedHtml }}
      />

      <Modal
        open={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
        title={selectedEvent ? `Register: ${selectedEvent.title}` : "Event Registration"}
      >
        <form onSubmit={handleRegisterSubmit} className="space-y-3">
          {selectedEvent?.event_date || selectedEvent?.location ? (
            <div className="text-[13px] text-[var(--ds-text-muted)]">
              {[selectedEvent.event_date, selectedEvent.location].filter(Boolean).join(" · ")}
            </div>
          ) : null}
          <div>
            <label className="block text-[12px] text-[var(--ds-text-muted)] mb-1">Full Name</label>
            <Input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Your full name" />
          </div>
          <div>
            <label className="block text-[12px] text-[var(--ds-text-muted)] mb-1">Email</label>
            <Input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
          </div>
          <div>
            <label className="block text-[12px] text-[var(--ds-text-muted)] mb-1">University (optional)</label>
            <Input value={university} onChange={(e) => setUniversity(e.target.value)} placeholder="e.g. Cairo University" />
          </div>
          <div>
            <label className="block text-[12px] text-[var(--ds-text-muted)] mb-1">WhatsApp / Phone (optional)</label>
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+20 ..." />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setSelectedEvent(null)}
              className="h-[36px] px-4 rounded-full border border-black/15 bg-white text-[14px] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-[36px] px-5 rounded-full bg-[#008751] hover:bg-[#006b3f] text-white text-[14px] font-medium border-0 cursor-pointer disabled:opacity-60"
            >
              {submitting ? "Submitting..." : "Confirm Registration"}
            </button>
          </div>
        </form>
      </Modal>
    </PublicShell>
  );
}
