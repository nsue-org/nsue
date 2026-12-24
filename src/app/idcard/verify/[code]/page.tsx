import React from "react";
import Link from "next/link";
import { Check, Clock, X } from "lucide-react";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

interface VerifyResult {
  reference_code: string;
  name_english: string;
  name_arabic: string | null;
  university: string;
  faculty: string | null;
  department: string | null;
  membership_tier: "normal" | "honorary";
  workflow_stage: string;
  is_valid: boolean;
  issued_at: string | null;
  expires_at: string | null;
}

export default async function VerifyIdCardPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const decoded = decodeURIComponent(code).trim().toUpperCase();

  let result: VerifyResult | null = null;
  try {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase.rpc("verify_nsue_id_card_qr", {
      p_reference_code: decoded,
    });
    if (data) result = data as VerifyResult;
  } catch {
    result = null;
  }

  return (
    <main
      data-design-system="notion-neue"
      className="min-h-dvh bg-white text-[rgba(0,0,0,0.95)] flex flex-col items-center justify-center px-5 py-12"
    >
      <div className="w-full max-w-[440px] space-y-6">
        <div className="flex items-center gap-2.5">
          <img
            src="/assets/website/nsue-logo-192.png"
            alt="NSUE"
            className="h-8 w-8 object-contain"
          />
          <span className="text-[14px] font-medium">NSUE ID Verification</span>
        </div>

        {!result ? (
          <div className="border-t border-[rgba(0,0,0,0.1)] pt-6 space-y-3">
            <div className="flex items-center gap-2 text-[#b42318]">
              <X size={18} />
              <span className="text-[18px] font-medium">Card not found</span>
            </div>
            <p className="text-[14px] text-[#78736f]">
              No NSUE membership card matches code{" "}
              <span className="font-mono text-[rgba(0,0,0,0.85)]">{decoded}</span>.
            </p>
          </div>
        ) : (
          <div className="border-t border-[rgba(0,0,0,0.1)] pt-6 space-y-5">
            <div className="flex items-center gap-2.5">
              {result.is_valid ? (
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#eef6f1] text-[#008751]">
                  <Check size={17} strokeWidth={2.5} />
                </span>
              ) : (
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#f4f3f3] text-[#78736f]">
                  <Clock size={16} />
                </span>
              )}
              <div>
                <h1 className="text-[20px] font-medium tracking-[-0.02em]">
                  {result.is_valid ? "Verified NSUE member" : "Pending / inactive"}
                </h1>
                <div className="font-mono text-[12px] text-[#78736f]">
                  {result.reference_code}
                </div>
              </div>
            </div>

            <div className="divide-y divide-[rgba(0,0,0,0.08)] border-t border-b border-[rgba(0,0,0,0.08)] text-[14px]">
              <Row label="Name" value={result.name_english} />
              {result.name_arabic ? (
                <div className="py-3 flex justify-between gap-4">
                  <span className="text-[#78736f]">Arabic name</span>
                  <span dir="rtl" className="font-medium text-right">
                    {result.name_arabic}
                  </span>
                </div>
              ) : null}
              <Row label="University" value={result.university} />
              {result.faculty || result.department ? (
                <Row
                  label="Faculty / dept."
                  value={[result.faculty, result.department].filter(Boolean).join(" / ")}
                />
              ) : null}
              <Row
                label="Tier"
                value={result.membership_tier === "honorary" ? "Honorary Member" : "Student Member"}
              />
              {result.issued_at ? (
                <Row
                  label="Issued"
                  value={new Date(result.issued_at).toLocaleDateString("en-GB")}
                />
              ) : null}
              {result.expires_at ? (
                <Row
                  label="Expires"
                  value={new Date(result.expires_at).toLocaleDateString("en-GB")}
                />
              ) : null}
            </div>
          </div>
        )}

        <Link
          href="/idcard/status"
          className="inline-block text-[13px] text-[#78736f] hover:text-[rgba(0,0,0,0.95)] underline underline-offset-4"
        >
          Track an application
        </Link>
      </div>
    </main>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="py-3 flex justify-between gap-4">
      <span className="text-[#78736f] shrink-0">{label}</span>
      <span className="font-medium text-right">{value}</span>
    </div>
  );
}
