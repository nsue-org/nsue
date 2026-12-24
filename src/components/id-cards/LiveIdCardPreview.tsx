"use client";

import React from "react";
import { Sparkles } from "lucide-react";

interface LiveIdCardPreviewProps {
  nameEnglish: string;
  nameArabic?: string;
  university: string;
  faculty?: string;
  department?: string;
  photoPreviewUrl?: string | null;
  tier: "normal" | "honorary";
  referenceCode?: string;
  compact?: boolean;
}

export function LiveIdCardPreview({
  nameEnglish,
  nameArabic,
  university,
  faculty,
  department,
  photoPreviewUrl,
  tier,
  referenceCode,
  compact = false,
}: LiveIdCardPreviewProps) {
  const isHonorary = tier === "honorary";
  const displayName = nameEnglish.trim() || "YOUR FULL NAME";
  const academicLine = [faculty, department].filter(Boolean).join(" • ");

  return (
    <div
      className={`relative mx-auto w-full overflow-hidden rounded-[20px] transition-all duration-500 select-none ${
        compact ? "max-w-[340px]" : "max-w-[400px]"
      } ${
        isHonorary
          ? "bg-gradient-to-br from-[#1f190d] via-[#2c2210] to-[#17120a] text-[#fff8e6] shadow-[0_20px_50px_-15px_rgba(180,135,25,0.45)] ring-2 ring-[#d4af37]/80"
          : "bg-gradient-to-br from-[#005f39] via-[#008751] to-[#004d2e] text-white shadow-[0_20px_50px_-15px_rgba(0,135,81,0.4)] ring-1 ring-white/25"
      }`}
    >
      {/* Subtle geometric accent */}
      <div
        className={`pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full blur-2xl transition-colors duration-500 ${
          isHonorary ? "bg-[#f0c75e]/25" : "bg-[#6ee7b7]/20"
        }`}
      />
      <div
        className={`pointer-events-none absolute -bottom-14 -left-10 h-36 w-36 rounded-full blur-2xl transition-colors duration-500 ${
          isHonorary ? "bg-[#b8860b]/25" : "bg-white/10"
        }`}
      />

      {/* Top Header Strip */}
      <div
        className={`relative flex items-center justify-between px-4 py-3 border-b ${
          isHonorary ? "border-[#d4af37]/30 bg-black/20" : "border-white/15 bg-black/10"
        }`}
      >
        <div className="flex items-center gap-2">
          <img
            src="/assets/website/nsue-logo-192.png"
            alt="NSUE"
            className="h-7 w-7 rounded-full bg-white p-0.5 object-contain shadow-sm"
          />
          <div className="leading-tight">
            <div className="text-[10.5px] font-bold tracking-[0.06em] uppercase opacity-95">
              NSUE • Egypt
            </div>
            <div className="text-[8.5px] opacity-75">
              Nigerian Students&apos; Union
            </div>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.08em] transition-all duration-300 ${
            isHonorary
              ? "bg-gradient-to-r from-[#f3d37a] to-[#c99722] text-[#1f1606] shadow-sm"
              : "bg-white/15 text-white border border-white/20"
          }`}
        >
          {isHonorary ? <Sparkles size={10} /> : null}
          {isHonorary ? "Honorary" : "Member"}
        </span>
      </div>

      {/* Main Card Body */}
      <div className="relative flex items-center gap-3.5 px-4 py-4">
        <div
          className={`h-[94px] w-[76px] shrink-0 overflow-hidden rounded-xl border-2 bg-white/15 flex items-center justify-center shadow-inner ${
            isHonorary ? "border-[#e5c158]" : "border-white/50"
          }`}
        >
          {photoPreviewUrl ? (
            <img
              src={photoPreviewUrl}
              alt={displayName}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="px-1 text-center text-[9px] font-semibold uppercase tracking-wide opacity-70">
              Your Photo
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="truncate text-[16px] font-bold tracking-tight leading-snug">
            {displayName}
          </div>
          {nameArabic ? (
            <div
              dir="rtl"
              className={`truncate text-[13.5px] font-medium leading-snug ${
                isHonorary ? "text-[#f5dfa0]" : "text-white/90"
              }`}
            >
              {nameArabic}
            </div>
          ) : null}
          <div
            className={`pt-0.5 truncate text-[11px] font-semibold ${
              isHonorary ? "text-[#e9c868]" : "text-[#d1fae5]"
            }`}
          >
            {university || "Your University"}
          </div>
          {academicLine ? (
            <div className="truncate text-[10px] opacity-80">{academicLine}</div>
          ) : null}
        </div>
      </div>

      {/* Footer Strip */}
      <div
        className={`relative flex items-center justify-between px-4 py-2 text-[9.5px] font-medium border-t ${
          isHonorary
            ? "border-[#d4af37]/25 bg-black/25 text-[#f0d58a]"
            : "border-white/10 bg-black/15 text-white/80"
        }`}
      >
        <span className="font-mono tracking-wider">
          {referenceCode || "ID: NSUE-PREVIEW"}
        </span>
        <span>
          {isHonorary ? "High Table • Priority Access" : "Official Student Card"}
        </span>
      </div>
    </div>
  );
}
