"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Search,
  Sparkles,
  Upload,
} from "lucide-react";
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

  // Pay-later receipt upload
  const [payFile, setPayFile] = useState<File | null>(null);
  const [payRef, setPayRef] = useState("");

  // Correction uploads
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
    if (r && e) {
      void lookup(r, e);
    }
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
      setSuccess("InstaPay proof uploaded! Our team will verify your payment soon.");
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

      const res = await fetch("/api/public/id-cards/correction", {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Correction upload failed");
      setSuccess("Update sent! Your application returned directly to the reviewing executive.");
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

  const currentIdx = app
    ? STAGE_ORDER_FOR_TRACKER.indexOf(app.workflow_stage)
    : -1;

  return (
    <main className="min-h-screen bg-[#f5f7f6] text-[#132018] pb-16">
      <header className="border-b border-[#e2e7e4] bg-white px-5 h-14 flex items-center justify-between">
        <Link
          href="/idcard/apply"
          className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#008751] hover:underline"
        >
          <ArrowLeft size={14} />
          <span>New Application</span>
        </Link>
        <div className="flex items-center gap-2">
          <img
            src="/assets/website/nsue-logo-192.png"
            alt="NSUE"
            className="h-6 w-6 object-contain"
          />
          <span className="text-[13px] font-bold">Track ID Card</span>
        </div>
      </header>

      <div className="mx-auto max-w-[600px] px-5 pt-8 space-y-6">
        <div className="text-center space-y-1.5">
          <h1 className="text-[26px] font-bold tracking-tight text-[#0d1f16]">
            Check your application status
          </h1>
          <p className="text-[13.5px] text-[#5e6b64]">
            Enter your Reference Code and email address to see live progress or re-upload a flagged item.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void lookup(refCode, email);
          }}
          className="rounded-3xl border border-[#e2e7e4] bg-white p-5 space-y-4 shadow-sm"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="text-[12px] font-semibold text-[#3a4540]">Reference Code</label>
              <input
                type="text"
                required
                value={refCode}
                onChange={(e) => setRefCode(e.target.value.toUpperCase())}
                placeholder="NSUE-ID-XXXXXX"
                className="w-full h-11 rounded-xl border border-[#d6ddd8] px-3.5 font-mono text-[14px] uppercase outline-none focus:border-[#008751]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[12px] font-semibold text-[#3a4540]">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full h-11 rounded-xl border border-[#d6ddd8] px-3.5 text-[14px] outline-none focus:border-[#008751]"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 rounded-full bg-[#008751] hover:bg-[#006b3f] text-white text-[14px] font-bold inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            <Search size={16} />
            <span>{loading ? "Checking..." : "Check Status"}</span>
          </button>
        </form>

        {error ? (
          <div className="rounded-2xl border border-[#f5c6c2] bg-[#fce8e6] px-4 py-3 text-[13px] text-[#b42318]">
            {error}
          </div>
        ) : null}

        {success ? (
          <div className="rounded-2xl border border-[#a8e6b5] bg-[#e6f4ea] px-4 py-3 text-[13px] font-medium text-[#0f6220]">
            {success}
          </div>
        ) : null}

        {app ? (
          <div className="rounded-3xl border border-[#e2e7e4] bg-white p-6 space-y-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[12px] font-bold text-[#008751]">
                    {app.reference_code}
                  </span>
                  {app.membership_tier === "honorary" ? (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-[#fef3c7] px-2 py-0.5 text-[10px] font-bold text-[#92400e]">
                      <Sparkles size={10} /> HONORARY
                    </span>
                  ) : null}
                </div>
                <h2 className="mt-1 text-[20px] font-bold text-[#0d1f16]">
                  {app.name_english}
                </h2>
                {app.name_arabic ? (
                  <p dir="rtl" className="text-[14px] text-[#4c5952]">
                    {app.name_arabic}
                  </p>
                ) : null}
                <p className="text-[13px] text-[#5e6b64]">{app.university}</p>
              </div>
              <span
                className={`rounded-full border px-3 py-1 text-[11.5px] font-bold ${getStageMeta(app.workflow_stage).badgeClass}`}
              >
                {getStageMeta(app.workflow_stage).label}
              </span>
            </div>

            {/* Visual Stage Progress */}
            {app.workflow_stage !== "rejected" ? (
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-1">
                {STAGE_ORDER_FOR_TRACKER.map((st, idx) => {
                  const done = currentIdx >= idx;
                  const meta = getStageMeta(st);
                  return (
                    <div
                      key={st}
                      className={`rounded-xl border px-2 py-2 text-center text-[10.5px] font-semibold ${
                        done
                          ? "border-[#008751] bg-[#eef8f2] text-[#0f5132]"
                          : "border-[#e6ebe8] bg-[#fafbfa] text-[#839089]"
                      }`}
                    >
                      <div className="flex justify-center mb-1">
                        {done ? (
                          <Check size={13} className="text-[#008751]" />
                        ) : (
                          <span className="text-[11px]">{idx + 1}</span>
                        )}
                      </div>
                      <div>{meta.shortLabel}</div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-2xl bg-[#fce8e6] border border-[#f5c6c2] p-4 text-[13px] text-[#b42318]">
                <strong>Application Rejected:</strong> {app.rejection_reason || "Please contact NSUE."}
              </div>
            )}

            {/* Correction Upload Form */}
            {app.workflow_stage === "needs_correction" && app.correction_token ? (
              <form
                onSubmit={handleSubmitCorrection}
                className="rounded-2xl border-2 border-[#f5c79e] bg-[#fff7ed] p-4 space-y-3.5"
              >
                <div className="flex items-start gap-2 text-[#9a3d00]">
                  <AlertTriangle size={18} className="shrink-0 mt-0.5" />
                  <div className="text-[13px]">
                    <div className="font-bold">Action Needed: {app.correction_reason}</div>
                    {app.correction_note ? (
                      <p className="mt-0.5">{app.correction_note}</p>
                    ) : null}
                  </div>
                </div>

                {(app.correction_fields.length === 0 ||
                  app.correction_fields.includes("profile_photo")) ? (
                  <FilePick label="Upload Updated Profile Photo" file={corrPhoto} onChange={setCorrPhoto} accept="image/*" />
                ) : null}
                {(app.correction_fields.length === 0 ||
                  app.correction_fields.includes("eligibility_doc")) ? (
                  <FilePick label="Upload Updated Student Proof (ID / قيد دراسي)" file={corrElig} onChange={setCorrElig} accept="image/*,application/pdf" />
                ) : null}
                {(app.correction_fields.length === 0 ||
                  app.correction_fields.includes("payment_proof")) ? (
                  <div className="space-y-2">
                    <FilePick label="Upload Updated InstaPay Receipt" file={corrPay} onChange={setCorrPay} accept="image/*,application/pdf" />
                    <input
                      type="text"
                      value={corrRef}
                      onChange={(e) => setCorrRef(e.target.value)}
                      placeholder="InstaPay reference (optional)"
                      className="w-full h-10 rounded-xl border border-[#f0d0b0] bg-white px-3 text-[13px]"
                    />
                  </div>
                ) : null}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-10 rounded-full bg-[#b84a00] hover:bg-[#943b00] text-white text-[13px] font-bold cursor-pointer disabled:opacity-50"
                >
                  {loading ? "Uploading..." : "Send Updated File(s)"}
                </button>
              </form>
            ) : null}

            {/* Pay-later upload section */}
            {app.workflow_stage !== "needs_correction" &&
            app.workflow_stage !== "rejected" &&
            app.payment_status === "Awaiting Payment" ? (
              <form
                onSubmit={handleUploadPayLater}
                className="rounded-2xl border border-[#fde293] bg-[#fffbeb] p-4 space-y-3"
              >
                <div className="text-[13px] font-bold text-[#92400e]">
                  Payment Pending — {formatMoney(app.total_amount, app.currency)}
                </div>
                <FilePick label="Upload InstaPay Receipt Screenshot" file={payFile} onChange={setPayFile} accept="image/*,application/pdf" />
                <input
                  type="text"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="InstaPay reference (optional)"
                  className="w-full h-10 rounded-xl border border-[#f3dda0] bg-white px-3 text-[13px]"
                />
                <button
                  type="submit"
                  disabled={loading || (!payFile && !payRef.trim())}
                  className="w-full h-10 rounded-full bg-[#008751] hover:bg-[#006b3f] text-white text-[13px] font-bold cursor-pointer disabled:opacity-50"
                >
                  Submit Payment Proof
                </button>
              </form>
            ) : null}

            {/* Order Summary */}
            <div className="border-t border-[#eef1ef] pt-4 space-y-2 text-[13px]">
              <div className="flex justify-between">
                <span>
                  ID Card ({app.membership_tier === "honorary" ? "Honorary" : "Normal"})
                </span>
                <span className="font-semibold">
                  {formatMoney(app.card_fee, app.currency)}
                </span>
              </div>
              {app.items.map((item, i) => (
                <div key={i} className="flex justify-between text-[#4c5952]">
                  <span>
                    {item.variant_label || item.item_name}
                    {item.selected_size ? ` (${item.selected_size})` : ""}
                  </span>
                  <span>{formatMoney(item.unit_price * item.quantity, app.currency)}</span>
                </div>
              ))}
              <div className="flex justify-between border-t border-[#eef1ef] pt-2 font-bold text-[14.5px]">
                <span>Total</span>
                <span className="text-[#008751]">
                  {formatMoney(app.total_amount, app.currency)}
                </span>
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
    <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[#008751]/50 bg-white px-3.5 py-2.5 text-[12.5px] font-medium text-[#1b3a2b]">
      <Upload size={14} className="text-[#008751] shrink-0" />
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
    <Suspense fallback={<div className="min-h-screen bg-[#f5f7f6]" />}>
      <StatusTrackerInner />
    </Suspense>
  );
}
