"use client";

import { PDFDocument } from "pdf-lib";
import { A4_HEIGHT, A4_WIDTH } from "@/components/workspace/letters/LetterheadSheet";
import {
  formatOfficialLetterDate,
  type OfficialLetterRecord,
} from "@/lib/workspace/letters-types";

async function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

interface TextRun {
  text: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
}

interface BodyParagraph {
  runs: TextRun[];
  kind: "p" | "div" | "bullet" | "text";
  gapAfter: number;
}

function extractBodyParagraphs(html: string): BodyParagraph[] {
  const wrapper = document.createElement("div");
  wrapper.innerHTML = html || "";
  const paragraphs: BodyParagraph[] = [];

  function collectRuns(
    node: Node,
    bold: boolean,
    italic: boolean,
    underline: boolean,
    out: TextRun[]
  ) {
    if (node.nodeType === Node.TEXT_NODE) {
      const txt = node.textContent ?? "";
      if (txt) out.push({ text: txt, bold, italic, underline });
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();
    if (tag === "br") {
      out.push({ text: "\n", bold, italic, underline });
      return;
    }
    const nextBold = bold || tag === "strong" || tag === "b";
    const nextItalic = italic || tag === "em" || tag === "i";
    const nextUnderline = underline || tag === "u";
    el.childNodes.forEach((child) =>
      collectRuns(child, nextBold, nextItalic, nextUnderline, out)
    );
  }

  wrapper.childNodes.forEach((node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const txt = node.textContent ?? "";
      if (txt.trim()) {
        paragraphs.push({
          runs: [{ text: txt, bold: false, italic: false, underline: false }],
          kind: "text",
          gapAfter: 0,
        });
      }
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();
    if (tag === "ul" || tag === "ol") {
      const items = el.querySelectorAll("li");
      items.forEach((li, i) => {
        const runs: TextRun[] = [];
        const prefix = tag === "ol" ? `${i + 1}. ` : "• ";
        runs.push({ text: prefix, bold: true, italic: false, underline: false });
        collectRuns(li, false, false, false, runs);
        const isLastItem = i === items.length - 1;
        // Matches CSS: li { margin-bottom: 3px; } and ul/ol { margin-bottom: 9px; }
        paragraphs.push({
          runs,
          kind: "bullet",
          gapAfter: isLastItem ? 9 : 3,
        });
      });
    } else if (tag === "p") {
      const runs: TextRun[] = [];
      collectRuns(el, false, false, false, runs);
      // Matches CSS: .nsue-letter-body p { margin: 0 0 8.5px 0; }
      paragraphs.push({ runs, kind: "p", gapAfter: 8.5 });
    } else {
      const runs: TextRun[] = [];
      collectRuns(el, false, false, false, runs);
      // Matches CSS: .nsue-letter-body div has no default bottom margin
      paragraphs.push({ runs, kind: "div", gapAfter: 0 });
    }
  });

  if (paragraphs.length > 0) {
    paragraphs[paragraphs.length - 1].gapAfter = 0;
  }

  return paragraphs;
}

interface WrappedLine {
  runs: TextRun[];
  extraGapAfter: number;
}

function wrapRunsToLines(
  ctx: CanvasRenderingContext2D,
  runs: TextRun[],
  fontSize: number,
  maxWidth: number
): TextRun[][] {
  const tokens: TextRun[] = [];
  for (const r of runs) {
    const parts = r.text.split(/(\n|\s+)/);
    for (const part of parts) {
      if (!part) continue;
      tokens.push({ ...r, text: part });
    }
  }

  const lines: TextRun[][] = [];
  let currentLine: TextRun[] = [];
  let currentWidth = 0;

  for (const tok of tokens) {
    if (tok.text === "\n") {
      lines.push(currentLine);
      currentLine = [];
      currentWidth = 0;
      continue;
    }
    ctx.font = `${tok.italic ? "italic " : ""}${tok.bold ? "700" : "400"} ${fontSize}px Inter, Arial, sans-serif`;
    const w = ctx.measureText(tok.text).width;
    if (currentLine.length > 0 && currentWidth + w > maxWidth && tok.text.trim()) {
      lines.push(currentLine);
      currentLine = [tok];
      currentWidth = w;
    } else {
      currentLine.push(tok);
      currentWidth += w;
    }
  }

  if (currentLine.length > 0 || lines.length === 0) {
    lines.push(currentLine);
  }

  return lines;
}

function wrapPlainText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [""];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width > maxWidth) {
      lines.push(current);
      current = words[i];
    } else {
      current = candidate;
    }
  }
  lines.push(current);
  return lines;
}

function drawContainedBottomCentered(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number
) {
  const natW = img.naturalWidth || boxW;
  const natH = img.naturalHeight || boxH;
  const scale = Math.min(boxW / natW, boxH / natH);
  const drawW = natW * scale;
  const drawH = natH * scale;
  const drawX = boxX + (boxW - drawW) / 2;
  const drawY = boxY + (boxH - drawH);
  ctx.drawImage(img, drawX, drawY, drawW, drawH);
}

function drawRunsLine(
  ctx: CanvasRenderingContext2D,
  runs: TextRun[],
  startX: number,
  baselineY: number,
  fontSize: number
) {
  let x = startX;
  for (const run of runs) {
    ctx.font = `${run.italic ? "italic " : ""}${run.bold ? "700" : "400"} ${fontSize}px Inter, Arial, sans-serif`;
    ctx.fillText(run.text, x, baselineY);
    const w = ctx.measureText(run.text).width;
    if (run.underline && w > 0) {
      ctx.save();
      ctx.lineWidth = 0.7;
      ctx.strokeStyle = ctx.fillStyle as string;
      ctx.beginPath();
      ctx.moveTo(x, baselineY + 1.5);
      ctx.lineTo(x + w, baselineY + 1.5);
      ctx.stroke();
      ctx.restore();
    }
    x += w;
  }
}

function drawStampOnCanvas(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((-11 * Math.PI) / 180);
  ctx.globalAlpha = 0.84;
  ctx.strokeStyle = "#0f6220";
  ctx.fillStyle = "#0f6220";

  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 40, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 1;
  ctx.setLineDash([2, 2]);
  ctx.beginPath();
  ctx.arc(0, 0, 35, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.beginPath();
  ctx.arc(0, 0, 24, 0, Math.PI * 2);
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.font = "700 8.5px Inter, Arial, sans-serif";
  ctx.fillText("NSUE", 0, -2);
  ctx.font = "700 4.8px Inter, Arial, sans-serif";
  ctx.fillText("OFFICIAL SEAL", 0, 7);
  ctx.font = "600 4.2px Inter, Arial, sans-serif";
  ctx.fillText("GENERAL SECRETARY", 0, 14);
  ctx.restore();
}

export async function generateOfficialLetterPdfBlob(
  letter: OfficialLetterRecord
): Promise<Blob> {
  const DPI_SCALE = 3; // 1788 x 2526 crisp A4
  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready.catch(() => {});
  }

  const bgImg = await loadImageElement("/Letterhead/Blank%20lettehead.svg");
  const presSigImg = letter.presidentApprovedAt
    ? await loadImageElement("/Letterhead/President%20Signature.svg").catch(
        () => null
      )
    : null;
  const gsSigImg = letter.gsApprovedAt
    ? await loadImageElement(
        "/Letterhead/General%20secretary%20signature.svg"
      ).catch(() => null)
    : null;

  const paragraphs = extractBodyParagraphs(letter.bodyHtml);
  const measureCanvas = document.createElement("canvas");
  const mCtx = measureCanvas.getContext("2d")!;

  const BODY_FONT_SIZE = 10.6;
  const BODY_LINE_H = 15.688; // 10.6 * 1.48 (matches LetterheadSheet.tsx)
  const MAX_BODY_W = 516;
  const FIRST_PAGE_BODY_TOP = 266;
  const NEXT_PAGE_BODY_TOP = 170;
  const MAX_BODY_BOTTOM_WITH_SIG = 586; // matches LetterheadSheet.tsx (268 + 318)
  const MAX_BODY_BOTTOM_NO_SIG = 692; // matches LetterheadSheet.tsx (268 + 425)

  const allLines: WrappedLine[] = [];
  for (const p of paragraphs) {
    const wrapped = wrapRunsToLines(mCtx, p.runs, BODY_FONT_SIZE, MAX_BODY_W);
    wrapped.forEach((lineRuns, i) => {
      const isLastLineOfPara = i === wrapped.length - 1;
      allLines.push({
        runs: lineRuns,
        extraGapAfter: isLastLineOfPara ? p.gapAfter : 0,
      });
    });
  }

  function measureLinesHeight(lines: WrappedLine[]): number {
    let h = 0;
    for (let i = 0; i < lines.length; i++) {
      h += BODY_LINE_H;
      if (i < lines.length - 1) {
        h += lines[i].extraGapAfter;
      }
    }
    return h;
  }

  const pagesLines: WrappedLine[][] = [];
  const totalBodyHeight = measureLinesHeight(allLines);
  const firstPageMaxWithSig = MAX_BODY_BOTTOM_WITH_SIG - FIRST_PAGE_BODY_TOP; // 320px
  const firstPageMaxNoSig = MAX_BODY_BOTTOM_NO_SIG - FIRST_PAGE_BODY_TOP; // 426px
  const nextPageMaxWithSig = MAX_BODY_BOTTOM_WITH_SIG - NEXT_PAGE_BODY_TOP; // 416px
  const nextPageMaxNoSig = MAX_BODY_BOTTOM_NO_SIG - NEXT_PAGE_BODY_TOP; // 522px

  if (allLines.length === 0 || totalBodyHeight <= firstPageMaxWithSig) {
    pagesLines.push(allLines);
  } else {
    let curPage: WrappedLine[] = [];
    let curHeight = 0;
    let pageIndex = 0;

    for (const line of allLines) {
      const limit = pageIndex === 0 ? firstPageMaxNoSig : nextPageMaxNoSig;
      const nextHeight =
        curPage.length === 0
          ? BODY_LINE_H
          : curHeight + curPage[curPage.length - 1].extraGapAfter + BODY_LINE_H;

      if (curPage.length > 0 && nextHeight > limit) {
        pagesLines.push(curPage);
        curPage = [line];
        curHeight = BODY_LINE_H;
        pageIndex += 1;
      } else {
        curPage.push(line);
        curHeight = nextHeight;
      }
    }

    if (curPage.length > 0) {
      const lastLimit =
        pagesLines.length === 0 ? firstPageMaxWithSig : nextPageMaxWithSig;
      if (curPage.length > 1 && curHeight > lastLimit) {
        const last = curPage.pop()!;
        pagesLines.push(curPage);
        pagesLines.push([last]);
      } else {
        pagesLines.push(curPage);
      }
    }
  }

  const pdfDoc = await PDFDocument.create();
  const totalPages = pagesLines.length;

  for (let pIdx = 0; pIdx < totalPages; pIdx++) {
    const canvas = document.createElement("canvas");
    canvas.width = A4_WIDTH * DPI_SCALE;
    canvas.height = A4_HEIGHT * DPI_SCALE;
    const ctx = canvas.getContext("2d")!;
    ctx.scale(DPI_SCALE, DPI_SCALE);

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, A4_WIDTH, A4_HEIGHT);
    ctx.drawImage(bgImg, 0, 0, A4_WIDTH, A4_HEIGHT);

    // Ref & Date (matches CSS top: 126px)
    ctx.fillStyle = "#141414";
    ctx.font = "500 10.5px Inter, Arial, sans-serif";
    ctx.fillText(letter.referenceNumber || "101-NSUE-26/27", 59, 136);
    ctx.font = "500 10.2px Inter, Arial, sans-serif";
    ctx.fillText(formatOfficialLetterDate(letter.letterDate), 456, 136);

    if (pIdx === 0) {
      // Freeform Recipient Block — preserves <br>, wrapping, bold/italic/underline
      const recipientParas = extractBodyParagraphs(letter.recipientName || "");
      let recY = 186.6; // top: 176px + 10.6px baseline
      ctx.fillStyle = "#141414";
      for (let rIdx = 0; rIdx < recipientParas.length; rIdx++) {
        const rp = recipientParas[rIdx];
        const recLines = wrapRunsToLines(ctx, rp.runs, 10.6, MAX_BODY_W);
        for (const rLine of recLines) {
          drawRunsLine(ctx, rLine, 40, recY, 10.6);
          recY += 15.37; // 10.6 * 1.45
        }
        if (rp.kind === "p" && rIdx < recipientParas.length - 1) {
          recY += 2; // matches .nsue-letter-recipient p { margin-bottom: 2px; }
        }
      }

      // Subject — centered, wrapped to MAX_BODY_W (matches CSS top: 232px, line-height: 1.35)
      ctx.font = "700 12px Inter, Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#111111";
      const subjectText = (
        letter.subject || "OFFICIAL CORRESPONDENCE"
      ).toUpperCase();
      const subjectLines = wrapPlainText(ctx, subjectText, MAX_BODY_W);
      let subjY = 244;
      for (const sLine of subjectLines) {
        ctx.fillText(sLine, A4_WIDTH / 2, subjY);
        subjY += 16.2; // 12 * 1.35
      }
      ctx.textAlign = "left";
    }

    // Body lines (matches CSS top: 266px on page 1, 170px on continuation pages)
    let lineY = (pIdx === 0 ? FIRST_PAGE_BODY_TOP : NEXT_PAGE_BODY_TOP) + BODY_FONT_SIZE;
    ctx.fillStyle = "#181818";
    const pageLines = pagesLines[pIdx];
    for (let i = 0; i < pageLines.length; i++) {
      const line = pageLines[i];
      drawRunsLine(ctx, line.runs, 40, lineY, BODY_FONT_SIZE);
      lineY += BODY_LINE_H;
      if (i < pageLines.length - 1) {
        lineY += line.extraGapAfter;
      }
    }

    // Signatures & Stamp on final page (exact match to LetterheadSheet.tsx)
    if (pIdx === totalPages - 1) {
      if (letter.includeStamp) {
        drawStampOnCanvas(ctx, 232, 632);
      }
      if (presSigImg) {
        drawContainedBottomCentered(ctx, presSigImg, 76, 596, 90, 70);
      }
      if (gsSigImg) {
        drawContainedBottomCentered(ctx, gsSigImg, 276, 606, 92, 58);
      }

      ctx.fillStyle = "#141414";
      ctx.font = "700 10.5px Inter, Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(letter.presidentName, 121, 684);
      ctx.fillText(letter.generalSecretaryName, 321, 684);
      ctx.textAlign = "left";
    }

    if (totalPages > 1) {
      ctx.fillStyle = "#5c5c5a";
      ctx.font = "500 8.5px Inter, Arial, sans-serif";
      ctx.fillText(`Page ${pIdx + 1} of ${totalPages}`, 40, A4_HEIGHT - 24);
    }

    const pngBytes = await new Promise<ArrayBuffer>((resolve) =>
      canvas.toBlob((blob) => resolve(blob!.arrayBuffer()), "image/png")
    );
    const embedded = await pdfDoc.embedPng(pngBytes);
    const page = pdfDoc.addPage([595.28, 841.89]);
    page.drawImage(embedded, {
      x: 0,
      y: 0,
      width: 595.28,
      height: 841.89,
    });
  }

  const pdfBytes = await pdfDoc.save();
  return new Blob([pdfBytes as unknown as BlobPart], {
    type: "application/pdf",
  });
}
