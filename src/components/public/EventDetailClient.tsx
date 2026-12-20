"use client";

import React, { useState } from "react";
import { Input, Modal, useToast } from "@/components/ui";
import type { PublicPostRecord } from "@/lib/public/site-data";

export function EventDetailActions({
  event,
  ctaLabel,
  ctaUrl,
}: {
  event: PublicPostRecord;
  ctaLabel: string;
  ctaUrl: string | null;
}) {
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [university, setUniversity] = useState("");
  const [phone, setPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/public/events/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          postId: event.id,
          fullName: fullName.trim(),
          email: email.trim(),
          university: university.trim(),
          phone: phone.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Registration failed");
      showToast(`Registered for ${event.title}!`);
      setOpen(false);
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

  if (ctaUrl) {
    const isExternal = /^https?:\/\//i.test(ctaUrl);
    return (
      <a
        href={ctaUrl}
        target={isExternal ? "_blank" : undefined}
        rel={isExternal ? "noopener noreferrer" : undefined}
        className="inline-flex items-center justify-center h-[42px] px-6 rounded-full bg-[#008751] hover:bg-[#006b3f] text-white text-[14px] font-medium no-underline transition-colors"
      >
        {ctaLabel}
      </a>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center justify-center h-[42px] px-6 rounded-full bg-[#008751] hover:bg-[#006b3f] text-white text-[14px] font-medium border-0 cursor-pointer transition-colors"
      >
        {ctaLabel}
      </button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={`Register: ${event.title}`}
      >
        <form onSubmit={handleSubmit} className="space-y-3">
          {event.event_date || event.location ? (
            <div className="text-[13px] text-[var(--ds-text-muted)]">
              {[event.event_date, event.location].filter(Boolean).join(" · ")}
            </div>
          ) : null}
          <div>
            <label className="block text-[12px] text-[var(--ds-text-muted)] mb-1">Full Name</label>
            <Input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your full name"
            />
          </div>
          <div>
            <label className="block text-[12px] text-[var(--ds-text-muted)] mb-1">Email</label>
            <Input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>
          <div>
            <label className="block text-[12px] text-[var(--ds-text-muted)] mb-1">
              University (optional)
            </label>
            <Input
              value={university}
              onChange={(e) => setUniversity(e.target.value)}
              placeholder="e.g. Cairo University"
            />
          </div>
          <div>
            <label className="block text-[12px] text-[var(--ds-text-muted)] mb-1">
              WhatsApp / Phone (optional)
            </label>
            <Input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+20 ..."
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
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
    </>
  );
}
