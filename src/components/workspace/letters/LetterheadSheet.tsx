"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  formatOfficialLetterDate,
  type OfficialLetterRecord,
} from "@/lib/workspace/letters-types";

export const A4_WIDTH = 596;
export const A4_HEIGHT = 842;

interface LetterheadSheetProps {
  letter: Pick<
    OfficialLetterRecord,
    | "referenceNumber"
    | "letterDate"
    | "recipientName"
    | "recipientInstitution"
    | "recipientExtra"
    | "subject"
    | "bodyHtml"
    | "presidentName"
    | "generalSecretaryName"
    | "includeStamp"
    | "presidentApprovedAt"
    | "gsApprovedAt"
    | "status"
  >;
  /** Scale factor for screen preview (e.g. 1.15 on desktop, 0.55 on mobile). Print always uses 1:1 A4. */
  scale?: number;
  /** Hide placeholder boxes when generating final print/PDF */
  forPrint?: boolean;
  /** Optional ref to the container holding all `.nsue-letter-page` elements */
  pagesContainerRef?: React.RefObject<HTMLDivElement | null>;
}

function splitHtmlIntoBlocks(html: string): string[] {
  const trimmed = (html || "").trim();
  if (!trimmed) return [];
  if (typeof window === "undefined") return [trimmed];

  const wrapper = document.createElement("div");
  wrapper.innerHTML = trimmed;
  const blocks: string[] = [];

  function pushNode(node: Node) {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent?.trim();
      if (text) blocks.push(`<p>${text}</p>`);
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as HTMLElement;
      if (el.tagName.toLowerCase() !== "table" && el.querySelector("table")) {
        el.childNodes.forEach(pushNode);
      } else {
        blocks.push(el.outerHTML);
      }
    }
  }

  wrapper.childNodes.forEach(pushNode);

  return blocks.length > 0 ? blocks : [trimmed];
}

function getTableBorderStyle(table: HTMLTableElement): "bordered" | "borderless" {
  const explicit = table.getAttribute("data-table-style");
  if (explicit === "bordered" || explicit === "borderless") return explicit;
  const borderAttr = table.getAttribute("border");
  if (borderAttr && Number(borderAttr) > 0) return "bordered";
  return "borderless";
}

function buildTableRowChunks(
  blocks: string[],
  measurer: HTMLDivElement
): { html: string; height: number }[] {
  const chunks: { html: string; height: number }[] = [];
  measurer.innerHTML = "";

  for (const block of blocks) {
    const temp = document.createElement("div");
    temp.innerHTML = block;
    const onlyChild = temp.firstElementChild;

    if (onlyChild && onlyChild.tagName.toLowerCase() === "table" && temp.children.length === 1) {
      const tableEl = onlyChild as HTMLTableElement;
      const rows = Array.from(tableEl.querySelectorAll("tr"));
      if (rows.length > 0) {
        const styleAttr = tableEl.getAttribute("style") || "";
        const classAttr = tableEl.getAttribute("class") || "";
        const tableStyle = getTableBorderStyle(tableEl);
        const colgroup = tableEl.querySelector("colgroup")?.outerHTML || "";

        // Measure the whole table first to preserve exact column widths
        const cloneWrap = document.createElement("div");
        cloneWrap.appendChild(tableEl.cloneNode(true));
        measurer.appendChild(cloneWrap);
        const liveRows = Array.from(cloneWrap.querySelectorAll("tr"));
        const colCount = Math.max(
          ...rows.map((r) =>
            Array.from(r.children).reduce(
              (sum, c) => sum + (Number(c.getAttribute("colspan")) || 1),
              0
            )
          ),
          1
        );

        // Estimate percentage widths from rendered first non-colspan cells
        let widthCols = "";
        const sampleRow = liveRows.find((r) => r.children.length === colCount);
        if (sampleRow) {
          const tableW = cloneWrap.querySelector("table")?.getBoundingClientRect().width || 516;
          if (tableW > 0) {
            const cols = Array.from(sampleRow.children).map((cell) => {
              const w = cell.getBoundingClientRect().width;
              return `<col style="width:${((w / tableW) * 100).toFixed(2)}%" />`;
            });
            widthCols = `<colgroup>${cols.join("")}</colgroup>`;
          }
        }

        liveRows.forEach((lr, idx) => {
          const rowH = lr.getBoundingClientRect().height || 16;
          const isFirst = idx === 0;
          const isLast = idx === liveRows.length - 1;
          const mb = isLast ? "margin-bottom:9px;" : "margin-bottom:0;";
          const mt = isFirst ? "margin-top:4px;" : "margin-top:0;";
          const rowHtml = `<table data-table-style="${tableStyle}" class="${classAttr}" style="${styleAttr};${mt}${mb}">${colgroup || widthCols}<tbody>${rows[idx].outerHTML}</tbody></table>`;
          chunks.push({ html: rowHtml, height: rowH + (isFirst ? 4 : 0) + (isLast ? 9 : 0) });
        });
        measurer.removeChild(cloneWrap);
        continue;
      }
    }

    measurer.appendChild(temp);
    chunks.push({ html: block, height: temp.getBoundingClientRect().height });
    measurer.removeChild(temp);
  }

  return chunks;
}

export function OfficialNsueStamp({ className = "" }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/Letterhead/stamp.svg"
      alt="Official NSUE General Secretariat Stamp"
      className={`object-contain ${className}`.trim()}
    />
  );
}

export function LetterheadSheet({
  letter,
  scale = 1,
  forPrint = false,
  pagesContainerRef,
}: LetterheadSheetProps) {
  const measureRef = useRef<HTMLDivElement | null>(null);
  const [pages, setPages] = useState<string[]>([letter.bodyHtml || ""]);

  const blocks = useMemo(
    () => splitHtmlIntoBlocks(letter.bodyHtml),
    [letter.bodyHtml]
  );

  // Measure blocks into A4 pages in real time
  useEffect(() => {
    const measurer = measureRef.current;
    if (!measurer || blocks.length === 0) {
      setPages([letter.bodyHtml || ""]);
      return;
    }

    const FIRST_PAGE_MAX_WITH_SIG = 318; // y: 268..586
    const FIRST_PAGE_MAX_NO_SIG = 425; // y: 268..693
    const NEXT_PAGE_MAX_WITH_SIG = 415; // y: 170..585
    const NEXT_PAGE_MAX_NO_SIG = 520; // y: 170..690

    const chunks = buildTableRowChunks(blocks, measurer);
    const totalHeight = chunks.reduce((a, b) => a + b.height, 0);
    if (totalHeight <= FIRST_PAGE_MAX_WITH_SIG) {
      setPages([blocks.join("")]);
      return;
    }

    const result: string[] = [];
    let currentBlocks: string[] = [];
    let currentHeight = 0;
    let pageIndex = 0;

    for (let i = 0; i < chunks.length; i++) {
      const h = chunks[i].height;
      const limit = pageIndex === 0 ? FIRST_PAGE_MAX_NO_SIG : NEXT_PAGE_MAX_NO_SIG;
      if (currentBlocks.length > 0 && currentHeight + h > limit) {
        result.push(currentBlocks.join(""));
        currentBlocks = [chunks[i].html];
        currentHeight = h;
        pageIndex += 1;
      } else {
        currentBlocks.push(chunks[i].html);
        currentHeight += h;
      }
    }

    if (currentBlocks.length > 0) {
      const lastLimit =
        result.length === 0 ? FIRST_PAGE_MAX_WITH_SIG : NEXT_PAGE_MAX_WITH_SIG;
      if (currentHeight > lastLimit && currentBlocks.length > 1) {
        const last = currentBlocks.pop()!;
        result.push(currentBlocks.join(""));
        result.push(last);
      } else {
        result.push(currentBlocks.join(""));
      }
    }

    setPages(result.length > 0 ? result : [""]);
  }, [blocks, letter.bodyHtml]);

  const formattedDate = formatOfficialLetterDate(letter.letterDate);
  const totalPages = pages.length;

  return (
    <div className="relative">
      {/* Hidden offscreen measurer matching exact body typography & width */}
      <div
        ref={measureRef}
        aria-hidden="true"
        className="pointer-events-none fixed -left-[9999px] -top-[9999px] opacity-0 nsue-letter-body"
        style={{
          width: "516px",
          fontSize: "10.6px",
          lineHeight: "1.48",
          fontFamily: "var(--font-inter), 'Inter', Arial, sans-serif",
        }}
      />

      <div
        ref={pagesContainerRef}
        className="flex flex-col items-center gap-6 print:gap-0"
      >
        {pages.map((pageHtml, idx) => {
          const isFirst = idx === 0;
          const isLast = idx === totalPages - 1;

          return (
            <div
              key={idx}
              style={{
                width: forPrint ? `${A4_WIDTH}px` : `${A4_WIDTH * scale}px`,
                height: forPrint ? `${A4_HEIGHT}px` : `${A4_HEIGHT * scale}px`,
              }}
              className="relative shrink-0 shadow-[0_12px_38px_rgba(0,0,0,0.12)] print:shadow-none bg-white overflow-hidden"
            >
              <div
                data-letter-page={idx + 1}
                className="nsue-letter-page relative bg-white text-[#141414]"
                style={{
                  width: `${A4_WIDTH}px`,
                  height: `${A4_HEIGHT}px`,
                  transform: forPrint ? undefined : `scale(${scale})`,
                  transformOrigin: "top left",
                  fontFamily: "var(--font-inter), 'Inter', Arial, sans-serif",
                }}
              >
                {/* Exact Figma Blank Letterhead SVG (signature lines & labels only on final page) */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={
                    isLast
                      ? "/Letterhead/Blank%20lettehead.svg"
                      : "/Letterhead/Blank%20lettehead%20no%20signatures.svg"
                  }
                  alt="NSUE Official Letterhead"
                  className="absolute inset-0 w-full h-full object-fill pointer-events-none select-none"
                />

                {/* Reference Number & Date on Page 1 (and Ref on continuation pages) */}
                <div
                  className="absolute font-medium text-[#141414]"
                  style={{
                    left: "59px",
                    top: "126px",
                    fontSize: "10.5px",
                    letterSpacing: "0.01em",
                  }}
                >
                  {letter.referenceNumber || "101-NSUE-26/27"}
                </div>

                <div
                  className="absolute font-medium text-[#141414]"
                  style={{
                    left: "456px",
                    top: "126px",
                    width: "110px",
                    fontSize: "10.2px",
                  }}
                >
                  {formattedDate}
                </div>

                {isFirst ? (
                  <>
                    {/* Freeform Recipient Block (no auto-prepended labels) */}
                    <div
                      className="absolute nsue-letter-recipient text-[#141414]"
                      style={{
                        left: "40px",
                        top: "176px",
                        width: "516px",
                        fontSize: "10.6px",
                        lineHeight: "1.45",
                      }}
                      dangerouslySetInnerHTML={{
                        __html: letter.recipientName || "",
                      }}
                    />

                    {/* Subject / Title */}
                    <div
                      className="absolute text-center font-bold uppercase text-[#111111]"
                      style={{
                        left: "40px",
                        top: "232px",
                        width: "516px",
                        fontSize: "12px",
                        lineHeight: "1.35",
                        letterSpacing: "0.02em",
                      }}
                    >
                      {letter.subject || "SUBJECT OF OFFICIAL LETTER"}
                    </div>

                    {/* Body Content (Page 1) */}
                    <div
                      className="absolute nsue-letter-body text-[#181818]"
                      style={{
                        left: "40px",
                        top: "266px",
                        width: "516px",
                        fontSize: "10.6px",
                        lineHeight: "1.48",
                      }}
                      dangerouslySetInnerHTML={{
                        __html:
                          pageHtml ||
                          '<p style="color:#9a9a98;">Start typing your letter content in the editor panel...</p>',
                      }}
                    />
                  </>
                ) : (
                  /* Continuation Page Body */
                  <div
                    className="absolute nsue-letter-body text-[#181818]"
                    style={{
                      left: "40px",
                      top: "170px",
                      width: "516px",
                      fontSize: "10.6px",
                      lineHeight: "1.48",
                    }}
                    dangerouslySetInnerHTML={{ __html: pageHtml }}
                  />
                )}

                {/* Signature & Stamp Layer on Final Page */}
                {isLast && (
                  <>
                    {/* Official NSUE Stamp */}
                    {letter.includeStamp && (
                      <div
                        className="absolute pointer-events-none select-none flex items-center justify-center"
                        style={{
                          left: "180px",
                          top: "598px",
                          width: "104px",
                          height: "67px",
                        }}
                      >
                        <OfficialNsueStamp className="w-full h-full" />
                      </div>
                    )}

                    {/* President Signature Slot */}
                    <div
                      className="absolute flex items-end justify-center"
                      style={{
                        left: "76px",
                        top: "596px",
                        width: "90px",
                        height: "70px",
                      }}
                    >
                      {letter.presidentApprovedAt ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src="/Letterhead/President%20Signature.svg"
                          alt="President Signature"
                          className="max-h-[68px] max-w-[88px] object-contain"
                        />
                      ) : (
                        !forPrint && (
                          <div className="print:hidden px-2 py-1 rounded border border-dashed border-[#b9b8b3] bg-white/80 text-[8px] text-[#78736f] text-center leading-tight">
                            Awaiting President Signature
                          </div>
                        )
                      )}
                    </div>

                    {/* President Editable Name */}
                    <div
                      className="absolute text-center font-bold text-[#141414]"
                      style={{
                        left: "32px",
                        top: "674px",
                        width: "178px",
                        fontSize: "10.5px",
                      }}
                    >
                      {letter.presidentName}
                    </div>

                    {/* General Secretary Signature Slot */}
                    <div
                      className="absolute flex items-end justify-center"
                      style={{
                        left: "276px",
                        top: "606px",
                        width: "92px",
                        height: "58px",
                      }}
                    >
                      {letter.gsApprovedAt ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src="/Letterhead/General%20secretary%20signature.svg"
                          alt="General Secretary Signature"
                          className="max-h-[54px] max-w-[88px] object-contain"
                        />
                      ) : (
                        !forPrint && (
                          <div className="print:hidden px-2 py-1 rounded border border-dashed border-[#b9b8b3] bg-white/80 text-[8px] text-[#78736f] text-center leading-tight">
                            Awaiting GS Signature
                          </div>
                        )
                      )}
                    </div>

                    {/* General Secretary Editable Name */}
                    <div
                      className="absolute text-center font-bold text-[#141414]"
                      style={{
                        left: "231px",
                        top: "674px",
                        width: "180px",
                        fontSize: "10.5px",
                      }}
                    >
                      {letter.generalSecretaryName}
                    </div>
                  </>
                )}

                {/* Multi-page Footer Page Numbering */}
                {totalPages > 1 && (
                  <div
                    className="absolute text-[#5c5c5a] font-medium"
                    style={{
                      left: "40px",
                      bottom: "24px",
                      fontSize: "8.5px",
                    }}
                  >
                    Page {idx + 1} of {totalPages}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Scoped typography rules for rich text body inside the A4 sheet */}
      <style jsx global>{`
        .nsue-letter-recipient p,
        .nsue-letter-recipient div {
          margin: 0 0 2px 0;
        }
        .nsue-letter-recipient strong,
        .nsue-letter-recipient b {
          font-weight: 700;
          color: #111111;
        }
        .nsue-letter-body p {
          margin: 0 0 8.5px 0;
        }
        .nsue-letter-body p:last-child {
          margin-bottom: 0;
        }
        .nsue-letter-body ul {
          margin: 4px 0 9px 18px;
          list-style-type: disc;
        }
        .nsue-letter-body ol {
          margin: 4px 0 9px 18px;
          list-style-type: decimal;
        }
        .nsue-letter-body li {
          margin-bottom: 3px;
        }
        .nsue-letter-body strong,
        .nsue-letter-body b {
          font-weight: 700;
          color: #111111;
        }
        .nsue-letter-body table {
          width: 100%;
          border-collapse: collapse;
          margin: 4px 0 9px 0;
          table-layout: auto;
        }
        .nsue-letter-body table th,
        .nsue-letter-body table td {
          vertical-align: top;
          text-align: left;
          padding: 1.5px 8px 1.5px 0;
          word-break: break-word;
        }
        .nsue-letter-body table th {
          font-weight: 700;
          color: #111111;
        }
        .nsue-letter-body table[data-table-style="bordered"] th,
        .nsue-letter-body table[data-table-style="bordered"] td {
          border: 0.75px solid #d0d0cb;
          padding: 3.5px 6px;
        }
        .nsue-letter-body table[data-table-style="bordered"] th {
          background-color: #f4f5f2;
        }
        .nsue-letter-editor table {
          width: 100%;
          border-collapse: collapse;
          margin: 6px 0;
          table-layout: auto;
        }
        .nsue-letter-editor table th,
        .nsue-letter-editor table td {
          vertical-align: top;
          text-align: left;
          padding: 4px 6px;
          min-width: 36px;
          border: 1px dashed #d6d6d2;
          word-break: break-word;
        }
        .nsue-letter-editor table th {
          font-weight: 700;
          color: #111111;
        }
        .nsue-letter-editor table[data-table-style="bordered"] th,
        .nsue-letter-editor table[data-table-style="bordered"] td {
          border: 1px solid #9ca39b;
        }
        .nsue-letter-editor table[data-table-style="bordered"] th {
          background-color: #f4f5f2;
        }
        @media print {
          @page {
            size: A4 portrait;
            margin: 0;
          }
          body {
            background: #ffffff !important;
          }
        }
      `}</style>
    </div>
  );
}
