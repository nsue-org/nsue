"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Printer } from "lucide-react";

interface PrintableCard {
  id: string;
  reference_code: string;
  name_english: string;
  name_arabic: string | null;
  university: string;
  faculty: string | null;
  department: string | null;
  date_of_birth: string | null;
  passport_number: string | null;
  membership_tier: "normal" | "honorary";
  issued_at: string | null;
  expires_at: string | null;
  photoUrl: string | null;
}

function formatDateSlash(iso: string | null | undefined, addYear = false): string {
  const d = iso ? new Date(iso) : new Date();
  if (addYear && !iso) d.setFullYear(d.getFullYear() + 1);
  return `${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()}`;
}

function formatDob(dob: string | null): string {
  if (!dob) return "—";
  const parts = dob.split("-");
  if (parts.length !== 3) return dob;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function PrintSheetInner() {
  const sp = useSearchParams();
  const idParam = sp.get("id")?.trim() ?? "";
  const batchIdParam = sp.get("batchId")?.trim() ?? "";
  const [cards, setCards] = useState<PrintableCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/id-cards/queue?stage=all", { cache: "no-store" });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Access denied");

        const all = (json.applications ?? []) as Array<Record<string, unknown>>;
        const matched = all.filter((a) => {
          if (idParam) return a.id === idParam;
          if (batchIdParam) return a.print_batch_id === batchIdParam;
          return a.workflow_stage === "print_queue";
        });

        const withPhotos: PrintableCard[] = await Promise.all(
          matched.map(async (a) => {
            let photoUrl: string | null = null;
            if (a.profile_photo_path) {
              try {
                const fr = await fetch(
                  `/api/id-cards/${encodeURIComponent(String(a.id))}/file?kind=profile_photo`
                );
                const fj = await fr.json();
                if (fr.ok && fj.url) photoUrl = fj.url as string;
              } catch {
                // continue without photo
              }
            }
            return {
              id: String(a.id),
              reference_code: String(a.reference_code),
              name_english: String(a.name_english || a.full_name || ""),
              name_arabic: a.name_arabic ? String(a.name_arabic) : null,
              university: String(a.university || ""),
              faculty: a.faculty ? String(a.faculty) : null,
              department: a.department ? String(a.department) : null,
              date_of_birth: a.date_of_birth ? String(a.date_of_birth) : null,
              passport_number: a.passport_number ? String(a.passport_number) : null,
              membership_tier: a.membership_tier === "honorary" ? "honorary" : "normal",
              issued_at: a.issued_at ? String(a.issued_at) : null,
              expires_at: a.expires_at ? String(a.expires_at) : null,
              photoUrl,
            };
          })
        );

        setCards(withPhotos);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not load printable cards");
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [idParam, batchIdParam]);

  return (
    <div className="min-h-screen bg-[#f4f3f3] text-[#2c2c2b]">
      <style>{`
        @page {
          size: 1011px 638px;
          margin: 0;
        }
        @media print {
          body { margin: 0 !important; background: #fff !important; }
          .print-toolbar { display: none !important; }
          .print-wrap { padding: 0 !important; gap: 0 !important; background: #fff !important; }
          .print-page {
            margin: 0 !important;
            box-shadow: none !important;
            border-radius: 0 !important;
            page-break-after: always;
            break-after: page;
          }
        }
      `}</style>

      {/* Toolbar */}
      <div className="print-toolbar sticky top-0 z-20 border-b border-[#e6e5e3] bg-white px-5 h-[56px] flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/idcard?stage=print_queue"
            className="inline-flex items-center gap-1.5 text-[13px] text-[#7d7a75] hover:text-[#2c2c2b]"
          >
            <ArrowLeft size={14} />
            <span>Back to Print Queue</span>
          </Link>
          <span className="text-[13px] text-[#7d7a75]">
            {cards.length} card{cards.length === 1 ? "" : "s"} ({cards.length * 2} sides)
          </span>
        </div>

        <button
          type="button"
          disabled={cards.length === 0}
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 h-[34px] px-4 rounded-[6px] bg-[#008751] hover:bg-[#006b3f] text-white text-[13px] font-medium disabled:opacity-40 cursor-pointer"
        >
          <Printer size={14} />
          <span>Print / Save PDF</span>
        </button>
      </div>

      <div className="print-wrap p-6 flex flex-col items-center gap-8">
        {loading ? (
          <p className="text-[14px] text-[#7d7a75] py-12">Preparing print-ready cards...</p>
        ) : error ? (
          <p className="text-[14px] text-[#cf5148] py-12">{error}</p>
        ) : cards.length === 0 ? (
          <p className="text-[14px] text-[#7d7a75] py-12">No cards found to print.</p>
        ) : (
          cards.map((card) => {
            const isHon = card.membership_tier === "honorary";
            const frontTpl = `/api/id-cards/templates/${isHon ? "honorary-front.png" : "member-front.png"}`;
            const backTpl = `/api/id-cards/templates/${isHon ? "honorary-back.png" : "member-back.png"}`;
            const nameParts = card.name_english.trim().split(/\s+/);
            const firstLine = nameParts.length > 2 ? nameParts.slice(0, 2).join(" ") : nameParts[0];
            const secondLine =
              nameParts.length > 2 ? nameParts.slice(2).join(" ") : nameParts.slice(1).join(" ");
            const displayId = card.reference_code.replace("NSUE-ID-", "NSE: ");

            return (
              <React.Fragment key={card.id}>
                {/* FRONT */}
                <div
                  className="print-page relative overflow-hidden bg-white shadow-lg"
                  style={{
                    width: "1011px",
                    height: "638px",
                    fontFamily: "var(--font-id-montserrat), Montserrat, sans-serif",
                  }}
                >
                  <img
                    src={frontTpl}
                    alt=""
                    className="absolute inset-0 w-full h-full object-cover"
                  />

                  {/* Photo circle (exact SVG coords x=78, y=172, 328x328) */}
                  <div
                    className="absolute overflow-hidden rounded-full bg-white"
                    style={{ left: "78px", top: "172px", width: "328px", height: "328px" }}
                  >
                    {card.photoUrl ? (
                      <img
                        src={card.photoUrl}
                        alt={card.name_english}
                        className="w-full h-full object-cover object-top"
                      />
                    ) : null}
                  </div>

                  {/* Student Name */}
                  <div
                    className="absolute text-[#064D24] font-bold leading-[1.06]"
                    style={{ left: "465px", top: "218px", fontSize: "44px", maxWidth: "510px" }}
                  >
                    <div>{firstLine}</div>
                    {secondLine ? <div>{secondLine}</div> : null}
                  </div>

                  {/* Tier Pill + ID Code */}
                  <div
                    className="absolute flex items-center gap-[14px]"
                    style={{ left: "465px", top: "322px" }}
                  >
                    <span
                      className="inline-flex items-center justify-center rounded-full"
                      style={{
                        height: "36px",
                        paddingLeft: "20px",
                        paddingRight: "20px",
                        backgroundColor: isHon ? "#C5A34E" : "#92D03F",
                        color: isHon ? "#FFFFFF" : "#064D24",
                        fontFamily: isHon
                          ? "var(--font-id-prosto), 'Prosto One', sans-serif"
                          : "var(--font-id-montserrat), Montserrat, sans-serif",
                        fontSize: "18px",
                        fontWeight: isHon ? 400 : 700,
                      }}
                    >
                      {isHon ? "HONORARY" : "MEMBER"}
                    </span>
                    <span
                      className="text-[#064D24] font-bold"
                      style={{ fontSize: "22px" }}
                    >
                      {displayId}
                    </span>
                  </div>

                  {/* English Details */}
                  <div
                    className="absolute text-[#064D24] space-y-[7px]"
                    style={{ left: "465px", top: "380px", fontSize: "15.5px", lineHeight: "1.25" }}
                  >
                    <div>
                      Institution: <strong>{card.university}</strong>
                    </div>
                    <div>
                      Field: <strong>{card.faculty || "—"}</strong>
                    </div>
                    <div>
                      Dept.: <strong>{card.department || "—"}</strong>
                    </div>
                    <div>
                      Academic Year: <strong>2026/2027</strong>
                    </div>
                    <div>
                      D.O.B.: <strong>{formatDob(card.date_of_birth)}</strong>
                    </div>
                    <div>
                      Passport Number: <strong>{card.passport_number || "—"}</strong>
                    </div>
                  </div>

                  {/* Arabic Details (Cairo, RTL) */}
                  <div
                    dir="rtl"
                    className="absolute text-[#064D24] text-right space-y-[7px]"
                    style={{
                      right: "29px",
                      top: "380px",
                      fontSize: "16px",
                      lineHeight: "1.25",
                      fontFamily: "var(--font-id-cairo), Cairo, sans-serif",
                      fontWeight: 700,
                      maxWidth: "255px",
                    }}
                  >
                    <div>الاسم: {card.name_arabic || "—"}</div>
                    <div>الجامعة: {card.university.replace(/ University$/i, "")}</div>
                    <div>الكلية: {card.faculty || "—"}</div>
                    <div>العام الدراسي: 2026/2027</div>
                    <div>ت. الميلاد: {formatDob(card.date_of_birth)}</div>
                    <div>رقم الجواز: {card.passport_number || "—"}</div>
                  </div>
                </div>

                {/* BACK */}
                <div
                  className="print-page relative overflow-hidden bg-white shadow-lg"
                  style={{
                    width: "1011px",
                    height: "638px",
                    fontFamily: "var(--font-id-montserrat), Montserrat, sans-serif",
                  }}
                >
                  <img
                    src={backTpl}
                    alt=""
                    className="absolute inset-0 w-full h-full object-cover"
                  />

                  {/* Dynamic Issue Date */}
                  <div
                    className="absolute text-white font-bold"
                    style={{ left: "54px", top: "118px", fontSize: "30px" }}
                  >
                    {formatDateSlash(card.issued_at, false)}
                  </div>

                  {/* Dynamic Expiry Date */}
                  <div
                    className="absolute text-white font-bold"
                    style={{ left: "54px", top: "216px", fontSize: "30px" }}
                  >
                    {formatDateSlash(card.expires_at, true)}
                  </div>

                  {/* Real QR Code placed cleanly inside exact white rounded QR box (x=771, y=53, 159x159) */}
                  <div
                    className="absolute bg-white flex items-center justify-center overflow-hidden"
                    style={{
                      left: "771px",
                      top: "53px",
                      width: "159px",
                      height: "159px",
                      borderRadius: "22px",
                      padding: "10px",
                    }}
                  >
                    <img
                      src={`/api/id-cards/${encodeURIComponent(card.id)}/qr`}
                      alt="Verification QR Code"
                      className="w-full h-full object-contain"
                    />
                  </div>
                </div>
              </React.Fragment>
            );
          })
        )}
      </div>
    </div>
  );
}

export default function IdCardPrintPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#f4f3f3]" />}>
      <PrintSheetInner />
    </Suspense>
  );
}
