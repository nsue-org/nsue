"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Check, Upload } from "lucide-react";
import {
  STAGE_ORDER_FOR_TRACKER,
  formatMoney,
  getStageMeta,
  type IdCardOrderItem,
  type IdCardWorkflowStage,
} from "@/lib/id-cards/types";

interface TrackedStatus {
  id: string;
  reference_code: string;
  name_english: string;
  name_arabic: string | null;
  university: string;
  membership_tier: "normal" | "honorary";
  card_fee: number;
  merch_total: number;
  total_amount: number;
  currency: string;
  payment_status: string;
  instapay_reference: string | null;
  workflow_stage: IdCardWorkflowStage;
  correction_reason: string | null;
  correction_note: string | null;
  correction_fields: string[];
  correction_token: string | null;
  rejection_reason: string | null;
  items: IdCardOrderItem[];
}

function StatusTrackerInner() {
  const sp = useSearchParams();
  const [refCode, setRefCode] = useState(sp.get("ref") ?? "");
  const [email, setEmail] = useState(sp.get("email") ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [app, setApp] = useState<TrackedStatus | null>(null);

  const [payFile, setPayFile] = useState<File | null>(null);
  const [payRef, setPayRef] = useState("");
  const [corrPhoto, setCorrPhoto] = useState<File | null>(null);
  const [corrElig, setCorrElig] = useState<File | null>(null);
  const [corrPay, setCorrPay] = useState<File | null>(null);
  const [corrRef, setCorrRef] = useState("");

  const lookup = useCallback(async (r: string, e: string) => {
    if (!r.trim() || !e.trim()) return;
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const qs = new URLSearchParams({ ref: r.trim(), email: e.trim() });
      const res = await fetch(`/api/public/id-cards/status?${qs.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Application not found");
      setApp(json.application as TrackedStatus);
    } catch (err) {
      setApp(null);
      setError(err instanceof Error ? err.message : "Could not find application");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const r = sp.get("ref");
    const e = sp.get("email");
    if (r && e) void lookup(r, e);
  }, [sp, lookup]);

  const handleUploadPayLater = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!app) return;
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const fd = new FormData();
      fd.set("action", "upload_proof");
      fd.set("referenceCode", app.reference_code);
      fd.set("email", email.trim());
      fd.set("instapayReference", payRef.trim());
      if (payFile) fd.set("proofFile", payFile);

      const res = await fetch("/api/public/id-cards", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Upload failed");
      setSuccess("Payment proof uploaded. Our team will verify it shortly.");
      setPayFile(null);
      setPayRef("");
      await lookup(app.reference_code, email);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload proof");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!app || !app.correction_token) return;
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const fd = new FormData();
      fd.set("referenceCode", app.reference_code);
      fd.set("correctionToken", app.correction_token);
      if (corrPhoto) fd.set("profilePhoto", corrPhoto);
      if (corrElig) fd.set("eligibilityDoc", corrElig);
      if (corrPay) fd.set("paymentProof", corrPay);
      if (corrRef.trim()) fd.set("instapayReference", corrRef.trim());

      const res = await fetch("/api/public/id-cards/correction", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Correction upload failed");
      setSuccess("Update sent. Your application returned directly to the reviewer.");
      setCorrPhoto(null);
      setCorrElig(null);
      setCorrPay(null);
      setCorrRef("");
      await lookup(app.reference_code, email);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not resubmit correction");
    } finally {
      setLoading(false);
    }
  };

  const currentIdx = app ? STAGE_ORDER_FOR_TRACKER.indexOf(app.workflow_stage) : -1;

  return (
    <main
      data-design-system="notion-neue"
      className="min-h-dvh bg-white text-[rgba(0,0,0,0.95)] pb-20"
    >
      <header className="h-[64px] border-b border-[rgba(0,0,0,0.08)] px-5 sm:px-8 flex items-center justify-between">
        <Link
          href="/idcard/apply"
          className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[rgba(0,0,0,0.75)] hover:text-[rgba(0,0,0,0.95)]"
        >
          <ArrowLeft size={14} />
          <span>Back to form</span>
        </Link>
        <div className="flex items-center gap-2 text-[14px] font-medium">
          <img src="/assets/website/nsue-logo-192.png" alt="NSUE" className="h-6 w-6 object-contain" />
          <span>Track status</span>
        </div>
      </header>

      <div className="mx-auto max-w-[580px] px-5 pt-12 space-y-8">
        <div className="space-y-2">
          <h1
            className="text-[32px] sm:text-[38px] font-medium tracking-[-0.025em] leading-[1.1]"
            style={{ fontFamily: "var(--ds-font-display)" }}
          >
            Track your application
          </h1>
          <p className="text-[15px] text-[#78736f]">
            Enter your reference code and email address to check progress or upload requested updates.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void lookup(refCode, email);
          }}
          className="space-y-5"
        >
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-[12.5px] font-medium text-[#78736f]">Reference code</span>
              <input
                type="text"
                required
                value={refCode}
                onChange={(e) => setRefCode(e.target.value.toUpperCase())}
                placeholder="NSUE-ID-XXXXXX"
                className="w-full h-[42px] border-0 border-b border-[rgba(0,0,0,0.2)] bg-transparent font-mono text-[15px] uppercase outline-none focus:border-[#008751] rounded-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[12.5px] font-medium text-[#78736f]">Email address</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full h-[42px] border-0 border-b border-[rgba(0,0,0,0.2)] bg-transparent text-[15px] outline-none focus:border-[#008751] rounded-none"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="h-[44px] px-7 rounded-full bg-[#008751] hover:bg-[#006b3f] text-white text-[14.5px] font-medium transition-colors cursor-pointer disabled:opacity-50"
          >
            {loading ? "Checking..." : "Check status"}
          </button>
        </form>

        {error ? <p className="text-[14px] text-[#b42318]">{error}</p> : null}
        {success ? <p className="text-[14px] font-medium text-[#006837]">{success}</p> : null}

        {app ? (
          <div className="border-t border-[rgba(0,0,0,0.1)] pt-7 space-y-7">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-0.5">
                <div className="font-mono text-[12px] text-[#78736f]">
                  {app.reference_code} · {app.membership_tier === "honorary" ? "Honorary" : "Normal"}
                </div>
                <h2 className="text-[22px] font-medium tracking-[-0.02em] text-[rgba(0,0,0,0.95)]">
                  {app.name_english}
                </h2>
                {app.name_arabic ? (
                  <p dir="rtl" className="text-[15px] text-[#57534e]">
                    {app.name_arabic}
                  </p>
                ) : null}
                <p className="text-[13.5px] text-[#78736f]">{app.university}</p>
              </div>
              <span className="rounded-full bg-[#f2f2f0] px-3 py-1 text-[12px] font-medium text-[rgba(0,0,0,0.85)]">
                {getStageMeta(app.workflow_stage).label}
              </span>
            </div>

            {app.workflow_stage !== "rejected" ? (
              <div className="border-t border-b border-[rgba(0,0,0,0.08)] py-4 grid grid-cols-3 sm:grid-cols-6 gap-2 text-center">
                {STAGE_ORDER_FOR_TRACKER.map((st, idx) => {
                  const done = currentIdx >= idx;
                  return (
                    <div key={st} className="space-y-1.5">
                      <div
                        className={`mx-auto flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-medium ${
                          done
                            ? "bg-[#008751] text-white"
                            : "bg-[#f2f2f0] text-[#78736f]"
                        }`}
                      >
                        {done ? <Check size={12} /> : idx + 1}
                      </div>
                      <div
                        className={`text-[11px] ${
                          done ? "text-[rgba(0,0,0,0.9)] font-medium" : "text-[#9b9691]"
                        }`}
                      >
                        {getStageMeta(st).shortLabel}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-[14px] text-[#b42318]">
                Rejected: {app.rejection_reason || "Please contact NSUE."}
              </p>
            )}

            {app.workflow_stage === "needs_correction" && app.correction_token ? (
              <form
                onSubmit={handleSubmitCorrection}
                className="rounded-[12px] border border-[rgba(0,0,0,0.14)] bg-[#fafaf9] p-5 space-y-4"
              >
                <div className="space-y-1">
                  <div className="text-[14px] font-medium text-[#b42318]">
                    Update required: {app.correction_reason}
                  </div>
                  {app.correction_note ? (
                    <p className="text-[13px] text-[#57534e]">{app.correction_note}</p>
                  ) : null}
                </div>

                {app.correction_fields.length === 0 ||
                app.correction_fields.includes("profile_photo") ? (
                  <FilePick label="Upload updated portrait photo" file={corrPhoto} onChange={setCorrPhoto} accept="image/*" />
                ) : null}
                {app.correction_fields.length === 0 ||
                app.correction_fields.includes("eligibility_doc") ? (
                  <FilePick label="Upload updated student proof" file={corrElig} onChange={setCorrElig} accept="image/*,application/pdf" />
                ) : null}
                {app.correction_fields.length === 0 ||
                app.correction_fields.includes("payment_proof") ? (
                  <div className="space-y-2.5">
                    <FilePick label="Upload updated InstaPay receipt" file={corrPay} onChange={setCorrPay} accept="image/*,application/pdf" />
                    <input
                      type="text"
                      value={corrRef}
                      onChange={(e) => setCorrRef(e.target.value)}
                      placeholder="InstaPay reference (optional)"
                      className="w-full h-[38px] rounded-[8px] border border-[rgba(0,0,0,0.14)] bg-white px-3 text-[13.5px] outline-none focus:border-[#008751]"
                    />
                  </div>
                ) : null}

                <button
                  type="submit"
                  disabled={loading}
                  className="h-[40px] px-6 rounded-full bg-[#008751] hover:bg-[#006b3f] text-white text-[13.5px] font-medium cursor-pointer disabled:opacity-50"
                >
                  {loading ? "Sending..." : "Submit update"}
                </button>
              </form>
            ) : null}

            {app.workflow_stage !== "needs_correction" &&
            app.workflow_stage !== "rejected" &&
            app.payment_status === "Awaiting Payment" ? (
              <form
                onSubmit={handleUploadPayLater}
                className="rounded-[12px] border border-[rgba(0,0,0,0.14)] bg-[#fafaf9] p-5 space-y-3.5"
              >
                <div className="text-[14px] font-medium text-[rgba(0,0,0,0.92)]">
                  Payment pending — {formatMoney(app.total_amount, app.currency)}
                </div>
                <FilePick label="Upload InstaPay receipt" file={payFile} onChange={setPayFile} accept="image/*,application/pdf" />
                <input
                  type="text"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="InstaPay reference (optional)"
                  className="w-full h-[38px] rounded-[8px] border border-[rgba(0,0,0,0.14)] bg-white px-3 text-[13.5px] outline-none focus:border-[#008751]"
                />
                <button
                  type="submit"
                  disabled={loading || (!payFile && !payRef.trim())}
                  className="h-[40px] px-6 rounded-full bg-[#008751] hover:bg-[#006b3f] text-white text-[13.5px] font-medium cursor-pointer disabled:opacity-50"
                >
                  Submit payment proof
                </button>
              </form>
            ) : null}

            <div className="divide-y divide-[rgba(0,0,0,0.07)] text-[14px]">
              <div className="py-2.5 flex justify-between">
                <span className="text-[#57534e]">
                  ID card ({app.membership_tier === "honorary" ? "Honorary" : "Normal"})
                </span>
                <span className="tabular-nums font-medium">
                  {formatMoney(app.card_fee, app.currency)}
                </span>
              </div>
              {app.items.map((item, i) => (
                <div key={i} className="py-2.5 flex justify-between text-[#57534e]">
                  <span>
                    {item.variant_label || item.item_name}
                    {item.selected_size ? ` · ${item.selected_size}` : ""}
                  </span>
                  <span className="tabular-nums">
                    {formatMoney(item.unit_price * item.quantity, app.currency)}
                  </span>
                </div>
              ))}
              <div className="py-3 flex justify-between font-medium text-[rgba(0,0,0,0.95)]">
                <span>Total</span>
                <span className="tabular-nums">{formatMoney(app.total_amount, app.currency)}</span>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </main>
  );
}

function FilePick({
  label,
  file,
  onChange,
  accept,
}: {
  label: string;
  file: File | null;
  onChange: (f: File | null) => void;
  accept: string;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 rounded-[8px] border border-[rgba(0,0,0,0.14)] bg-white px-3.5 py-2.5 text-[13px] text-[rgba(0,0,0,0.8)] hover:bg-[#f5f5f4]">
      <Upload size={14} className="text-[#78736f] shrink-0" />
      <span className="truncate">{file ? file.name : label}</span>
      <input
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => onChange(e.target.files?.[0] ?? null)}
      />
    </label>
  );
}

export default function IdCardStatusPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <StatusTrackerInner />
    </Suspense>
  );
}
