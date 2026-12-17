"use client";

import React, { useState } from "react";
import { PublicShell } from "@/components/public/PublicShell";
import { getButtonClasses } from "@/components/ui";

export default function WestAfricanConferenceConcernsPage() {
  const [fullName, setFullName] = useState("");
  const [university, setUniversity] = useState("");
  const [phone, setPhone] = useState("");
  const [concern, setConcern] = useState("");
  const [suggestedSolution, setSuggestedSolution] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmitted(false);
    setError(null);

    try {
      const res = await fetch("/api/public/conference-concerns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          university,
          phone,
          concern,
          suggestedSolution,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Could not submit your concern.");
      }

      setSubmitted(true);
      setFullName("");
      setUniversity("");
      setPhone("");
      setConcern("");
      setSuggestedSolution("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not submit your concern."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicShell theme="notion-neue">
      <section
        className="mx-auto max-w-[760px] px-4 sm:px-6 py-12 md:py-16 space-y-6"
        style={{ fontFamily: "var(--ds-font-body)" }}
      >
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="inline-flex w-fit items-center gap-2 rounded-full bg-[var(--ds-bg-secondary)] px-3 py-1 text-[12px] font-medium text-[var(--ds-text-active)]">
              <span>West African Students&apos; Conference · 22 December 2026</span>
            </div>
            <div className="flex items-center gap-4 sm:gap-5">
              <img
                src="/assets/website/nsue-logo.png"
                alt="NSUE"
                className="h-16 sm:h-20 md:h-24 w-auto max-w-[120px] sm:max-w-[140px] object-contain"
              />
              <span
                aria-hidden="true"
                className="select-none text-[26px] sm:text-[30px] md:text-[34px] font-light leading-none text-[#78736f]"
              >
                &times;
              </span>
              <img
                src="/assets/website/Al-Azhar-logo.png"
                alt="Al-Azhar"
                className="h-16 sm:h-20 md:h-24 w-auto max-w-[120px] sm:max-w-[140px] object-contain"
              />
            </div>
          </div>
          <h1
            className="m-0 text-[28px] sm:text-[36px] font-semibold leading-[1.2] tracking-tight text-[var(--ds-text-primary)]"
            style={{ fontFamily: "var(--ds-font-display)" }}
          >
            Submit Your Concerns to Be Raised at the West African Students&apos;
            Conference 2026.
          </h1>
          <p className="m-0 text-[15px] leading-[24px] text-[var(--ds-text-muted)]">
            Share the challenges affecting students at your campus and your
            recommendations so NSUE can represent your voice at the conference.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-[16px] border border-[#e3e2e0] bg-white p-6 md:p-8 space-y-5"
        >
          <div>
            <label
              htmlFor="wasc-full-name"
              className="block text-[13px] font-medium text-[#2c2c2b] mb-1.5"
            >
              Full Name{" "}
              <span className="text-[12px] font-normal text-[#78736f]">
                (Optional)
              </span>
            </label>
            <input
              id="wasc-full-name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your full name"
              className="w-full rounded-[8px] border border-[#d6d4d0] bg-white px-3.5 py-2.5 text-[14px] text-[var(--ds-text-primary)] focus:outline-none focus:ring-2 focus:ring-[#008751]"
            />
          </div>

          <div>
            <label
              htmlFor="wasc-university"
              className="block text-[13px] font-medium text-[#2c2c2b] mb-1.5"
            >
              University / School <span className="text-[#b01601]">*</span>
            </label>
            <input
              id="wasc-university"
              type="text"
              required
              value={university}
              onChange={(e) => setUniversity(e.target.value)}
              placeholder="e.g. Al-Azhar University, Cairo University"
              className="w-full rounded-[8px] border border-[#d6d4d0] bg-white px-3.5 py-2.5 text-[14px] text-[var(--ds-text-primary)] focus:outline-none focus:ring-2 focus:ring-[#008751]"
            />
          </div>

          <div>
            <label
              htmlFor="wasc-phone"
              className="block text-[13px] font-medium text-[#2c2c2b] mb-1.5"
            >
              Phone Number{" "}
              <span className="text-[12px] font-normal text-[#78736f]">
                (Optional)
              </span>
            </label>
            <input
              id="wasc-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+20 ..."
              className="w-full rounded-[8px] border border-[#d6d4d0] bg-white px-3.5 py-2.5 text-[14px] text-[var(--ds-text-primary)] focus:outline-none focus:ring-2 focus:ring-[#008751]"
            />
          </div>

          <div>
            <label
              htmlFor="wasc-concern"
              className="block text-[13px] font-medium text-[#2c2c2b] mb-1.5"
            >
              What is the problem or concern you want NSUE to raise at the
              conference? <span className="text-[#b01601]">*</span>
            </label>
            <textarea
              id="wasc-concern"
              required
              rows={4}
              value={concern}
              onChange={(e) => setConcern(e.target.value)}
              placeholder="Describe the problem or concern clearly..."
              className="w-full rounded-[8px] border border-[#d6d4d0] bg-white px-3.5 py-2.5 text-[14px] text-[var(--ds-text-primary)] focus:outline-none focus:ring-2 focus:ring-[#008751]"
            />
          </div>

          <div>
            <label
              htmlFor="wasc-solution"
              className="block text-[13px] font-medium text-[#2c2c2b] mb-1.5"
            >
              What do you think should be done to address this problem?{" "}
              <span className="text-[#b01601]">*</span>
            </label>
            <textarea
              id="wasc-solution"
              required
              rows={4}
              value={suggestedSolution}
              onChange={(e) => setSuggestedSolution(e.target.value)}
              placeholder="Share your suggested solution or recommendation..."
              className="w-full rounded-[8px] border border-[#d6d4d0] bg-white px-3.5 py-2.5 text-[14px] text-[var(--ds-text-primary)] focus:outline-none focus:ring-2 focus:ring-[#008751]"
            />
          </div>

          {error ? (
            <div
              role="alert"
              className="rounded-[8px] border border-[#f5c2c7] bg-[#fff5f5] px-4 py-3 text-[13px] text-[#b01601]"
            >
              {error}
            </div>
          ) : null}

          {submitted ? (
            <div
              role="status"
              className="rounded-[8px] border border-[#b7e4c7] bg-[#eef6f1] px-4 py-3 text-[14px] text-[#006837]"
            >
              Thank you! Your concern has been submitted to NSUE for the West
              African Students&apos; Conference 2026.
            </div>
          ) : null}

          <div className="pt-1">
            <button
              type="submit"
              disabled={submitting}
              className={getButtonClasses({
                variant: "primary",
                size: "md",
              })}
            >
              {submitting ? "Submitting..." : "Submit Concern"}
            </button>
          </div>
        </form>
      </section>
    </PublicShell>
  );
}
