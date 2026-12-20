"use client";

import React, { useState } from "react";
import { CheckCircle2, Mail } from "lucide-react";

const CATEGORIES = [
  "Clothes & Essentials",
  "Books & Study Materials",
  "Food & Welfare Supplies",
  "Professional Service / Skills",
  "Equipment & Electronics",
  "Housing / Temporary Support",
  "Other",
];

export function GiveInKindForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [location, setLocation] = useState("");
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/public/give-in-kind", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          category,
          location: location.trim(),
          details: details.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to send message");
      setSent(true);
      setName("");
      setEmail("");
      setPhone("");
      setLocation("");
      setDetails("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send message");
    } finally {
      setSubmitting(false);
    }
  };

  if (sent) {
    return (
      <div className="rounded-[16px] border border-[#008751]/30 bg-[#eef6f1] p-6 sm:p-8 text-center space-y-3">
        <CheckCircle2 className="mx-auto text-[#008751]" size={36} />
        <h2 className="m-0 text-[22px] font-semibold text-[#004d2c]">
          Thank you for reaching out
        </h2>
        <p className="m-0 text-[15px] leading-[22px] text-[#006837]">
          Your offer has been sent to{" "}
          <a
            href="mailto:nsuegypt@gmail.com"
            className="font-medium underline text-[#004d2c]"
          >
            nsuegypt@gmail.com
          </a>
          . Our team will contact you shortly to coordinate pickup or delivery.
        </p>
        <button
          type="button"
          onClick={() => setSent(false)}
          className="mt-2 inline-flex items-center justify-center h-[40px] px-5 rounded-full bg-white border border-[#008751]/30 text-[#006837] text-[14px] font-medium cursor-pointer hover:bg-[#f4faf6]"
        >
          Send another offer
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-[16px] border border-black/10 bg-white shadow-[0_0.7px_1.462px_rgba(0,0,0,0.016),0_3px_9px_rgba(0,0,0,0.03)] p-6 sm:p-8 space-y-5"
    >
      <div>
        <h2 className="m-0 text-[24px] font-semibold text-[#000000]">
          Tell us what you&apos;d like to give
        </h2>
        <p className="mt-1.5 mb-0 text-[14px] text-[#615d59]">
          Your message goes directly to{" "}
          <a
            href="mailto:nsuegypt@gmail.com"
            className="text-[#006837] font-medium underline"
          >
            nsuegypt@gmail.com
          </a>
          .
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="gik-name"
            className="block text-[13px] font-medium text-[#615d59] mb-1.5"
          >
            Full Name *
          </label>
          <input
            id="gik-name"
            required
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            className="w-full h-[42px] px-3.5 rounded-[10px] border border-black/15 bg-white text-[14px] text-[#000000] focus:outline-none focus:border-[#008751]"
          />
        </div>
        <div>
          <label
            htmlFor="gik-email"
            className="block text-[13px] font-medium text-[#615d59] mb-1.5"
          >
            Email *
          </label>
          <input
            id="gik-email"
            required
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full h-[42px] px-3.5 rounded-[10px] border border-black/15 bg-white text-[14px] text-[#000000] focus:outline-none focus:border-[#008751]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="gik-phone"
            className="block text-[13px] font-medium text-[#615d59] mb-1.5"
          >
            Phone / WhatsApp (optional)
          </label>
          <input
            id="gik-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+20 ..."
            className="w-full h-[42px] px-3.5 rounded-[10px] border border-black/15 bg-white text-[14px] text-[#000000] focus:outline-none focus:border-[#008751]"
          />
        </div>
        <div>
          <label
            htmlFor="gik-location"
            className="block text-[13px] font-medium text-[#615d59] mb-1.5"
          >
            City / Area (optional)
          </label>
          <input
            id="gik-location"
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="e.g. Nasr City, Cairo"
            className="w-full h-[42px] px-3.5 rounded-[10px] border border-black/15 bg-white text-[14px] text-[#000000] focus:outline-none focus:border-[#008751]"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="gik-category"
          className="block text-[13px] font-medium text-[#615d59] mb-1.5"
        >
          What would you like to contribute? *
        </label>
        <select
          id="gik-category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="w-full h-[42px] px-3.5 rounded-[10px] border border-black/15 bg-white text-[14px] text-[#000000] focus:outline-none focus:border-[#008751]"
        >
          {CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label
          htmlFor="gik-details"
          className="block text-[13px] font-medium text-[#615d59] mb-1.5"
        >
          Describe your item or service *
        </label>
        <textarea
          id="gik-details"
          required
          rows={4}
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          placeholder="For example: gently used textbooks, winter clothes, food supplies, tutoring, medical/legal advice, or graphic design help..."
          className="w-full p-3.5 rounded-[10px] border border-black/15 bg-white text-[14px] text-[#000000] focus:outline-none focus:border-[#008751] resize-none"
        />
      </div>

      {error ? (
        <div className="p-3 rounded-[8px] bg-[#fdf2f2] border border-[#cf5148]/30 text-[13px] text-[#b01601]">
          {error}
        </div>
      ) : null}

      <button
        type="submit"
        disabled={submitting}
        className="w-full inline-flex items-center justify-center gap-2 h-[46px] rounded-full bg-[#008751] hover:bg-[#006b3f] text-white text-[15px] font-medium border-0 cursor-pointer transition-colors disabled:opacity-60"
      >
        <Mail size={16} />
        <span>{submitting ? "Sending..." : "Send to NSUE"}</span>
      </button>
    </form>
  );
}
