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

interface TableCellData {
  runs: TextRun[];
  colSpan: number;
  isHeader: boolean;
}

interface TableRowData {
  cells: TableCellData[];
  isHeader: boolean;
}

interface TableBlockData {
  rows: TableRowData[];
  bordered: boolean;
  colCount: number;
}

type BodyBlock =
  | {
      runs: TextRun[];
      kind: "p" | "div" | "bullet" | "text";
      gapAfter: number;
    }
  | {
      kind: "table";
      table: TableBlockData;
      gapAfter: number;
    };

function collectCellRuns(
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
  const nextBold = bold || tag === "strong" || tag === "b" || tag === "th";
  const nextItalic = italic || tag === "em" || tag === "i";
  const nextUnderline = underline || tag === "u";
  const isBlockChild = tag === "p" || tag === "div" || tag === "li";
  if (isBlockChild && out.length > 0 && out[out.length - 1].text !== "\n") {
    out.push({ text: "\n", bold: false, italic: false, underline: false });
  }
  el.childNodes.forEach((child) =>
    collectCellRuns(child, nextBold, nextItalic, nextUnderline, out)
  );
  if (isBlockChild && out.length > 0 && out[out.length - 1].text !== "\n") {
    out.push({ text: "\n", bold: false, italic: false, underline: false });
  }
}

function isTableBordered(table: HTMLElement): boolean {
  const explicit = table.getAttribute("data-table-style");
  if (explicit === "bordered") return true;
  if (explicit === "borderless") return false;
  const borderAttr = table.getAttribute("border");
  if (borderAttr && Number(borderAttr) > 0) return true;
  return false;
}

function extractBodyBlocks(html: string): BodyBlock[] {
  const wrapper = document.createElement("div");
  wrapper.innerHTML = html || "";
  const blocks: BodyBlock[] = [];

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

  function processContainer(container: Node) {
    container.childNodes.forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const txt = node.textContent ?? "";
        if (txt.trim()) {
          blocks.push({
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

      if (tag === "table") {
        const trNodes = Array.from(el.querySelectorAll("tr"));
        const rows: TableRowData[] = [];
        let colCount = 1;

        for (const tr of trNodes) {
          const cellNodes = Array.from(tr.children).filter((child) => {
            const ct = child.tagName.toLowerCase();
            return ct === "td" || ct === "th";
          }) as HTMLElement[];
          if (cellNodes.length === 0) continue;

          let spanSum = 0;
          const cells: TableCellData[] = cellNodes.map((cell) => {
            const isHeader = cell.tagName.toLowerCase() === "th";
            const colSpan = Math.max(1, Number(cell.getAttribute("colspan")) || 1);
            spanSum += colSpan;
            const runs: TextRun[] = [];
            collectCellRuns(cell, isHeader, false, false, runs);
            // Trim trailing newline added by block child inside cell
            while (runs.length > 0 && runs[runs.length - 1].text === "\n") {
              runs.pop();
            }
            return { runs, colSpan, isHeader };
          });

          colCount = Math.max(colCount, spanSum);
          const isHeaderRow =
            tr.parentElement?.tagName.toLowerCase() === "thead" ||
            cells.every((c) => c.isHeader);
          rows.push({ cells, isHeader: isHeaderRow });
        }

        if (rows.length > 0) {
          blocks.push({
            kind: "table",
            table: {
              rows,
              bordered: isTableBordered(el),
              colCount,
            },
            gapAfter: 9,
          });
        }
      } else if (tag === "ul" || tag === "ol") {
        const items = el.querySelectorAll("li");
        items.forEach((li, i) => {
          const runs: TextRun[] = [];
          const prefix = tag === "ol" ? `${i + 1}. ` : "• ";
          runs.push({ text: prefix, bold: true, italic: false, underline: false });
          collectRuns(li, false, false, false, runs);
          const isLastItem = i === items.length - 1;
          // Matches CSS: li { margin-bottom: 3px; } and ul/ol { margin-bottom: 9px; }
          blocks.push({
            runs,
            kind: "bullet",
            gapAfter: isLastItem ? 9 : 3,
          });
        });
      } else if (el.querySelector("table, ul, ol")) {
        // Unwrap containers (like <div> or <p>) that wrap a <table> or list
        processContainer(el);
      } else if (tag === "p") {
        const runs: TextRun[] = [];
        collectRuns(el, false, false, false, runs);
        // Matches CSS: .nsue-letter-body p { margin: 0 0 8.5px 0; }
        blocks.push({ runs, kind: "p", gapAfter: 8.5 });
      } else {
        const runs: TextRun[] = [];
        collectRuns(el, false, false, false, runs);
        // Matches CSS: .nsue-letter-body div has no default bottom margin
        blocks.push({ runs, kind: "div", gapAfter: 0 });
      }
    });
  }

  processContainer(wrapper);

  if (blocks.length > 0) {
    blocks[blocks.length - 1].gapAfter = 0;
  }

  return blocks;
}

interface WrappedTableCell {
  lines: TextRun[][];
  colSpan: number;
  isHeader: boolean;
}

type PageItem =
  | {
      kind: "line";
      runs: TextRun[];
      height: number;
      extraGapAfter: number;
    }
  | {
      kind: "tableRow";
      cells: WrappedTableCell[];
      colWidths: number[];
      bordered: boolean;
      isHeader: boolean;
      padX: number;
      padY: number;
      height: number;
      extraGapAfter: number;
    };

function measureRunsWidth(
  ctx: CanvasRenderingContext2D,
  runs: TextRun[],
  fontSize: number
): number {
  let maxW = 0;
  let curW = 0;
  for (const r of runs) {
    const parts = r.text.split("\n");
    for (let i = 0; i < parts.length; i++) {
      if (i > 0) {
        maxW = Math.max(maxW, curW);
        curW = 0;
      }
      const txt = parts[i];
      if (!txt) continue;
      ctx.font = `${r.italic ? "italic " : ""}${r.bold ? "700" : "400"} ${fontSize}px Inter, Arial, sans-serif`;
      curW += ctx.measureText(txt).width;
    }
  }
  return Math.max(maxW, curW);
}

function computeTableColumnWidths(
  ctx: CanvasRenderingContext2D,
  table: TableBlockData,
  fontSize: number,
  maxTableWidth: number,
  padX: number
): number[] {
  const { colCount, rows } = table;
  const natural = new Array<number>(colCount).fill(24);

  for (const row of rows) {
    let colIdx = 0;
    for (const cell of row.cells) {
      if (cell.colSpan === 1 && colIdx < colCount) {
        const w = measureRunsWidth(ctx, cell.runs, fontSize) + padX * 2 + 4;
        natural[colIdx] = Math.max(natural[colIdx], w);
      }
      colIdx += cell.colSpan;
    }
  }

  const totalNatural = natural.reduce((a, b) => a + b, 0);
  if (totalNatural <= maxTableWidth) {
    // If bordered, stretch columns proportionally to fill the full letterhead width cleanly
    if (table.bordered && totalNatural > 0) {
      const ratio = maxTableWidth / totalNatural;
      return natural.map((w) => w * ratio);
    }
    return natural;
  }

  // Scale down proportionally while keeping narrow columns readable
  const minWidths = natural.map((w) => Math.min(w, 30));
  const totalMin = minWidths.reduce((a, b) => a + b, 0);
  if (totalMin >= maxTableWidth) {
    return new Array<number>(colCount).fill(maxTableWidth / colCount);
  }

  const flexNeed = natural.map((w, i) => Math.max(0, w - minWidths[i]));
  const totalFlex = flexNeed.reduce((a, b) => a + b, 0) || 1;
  const remaining = maxTableWidth - totalMin;

  return natural.map((_, i) => minWidths[i] + (flexNeed[i] / totalFlex) * remaining);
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

function drawStampImageCentered(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number
) {
  const natW = img.naturalWidth || 101;
  const natH = img.naturalHeight || 65;
  const scale = Math.min(boxW / natW, boxH / natH);
  const drawW = natW * scale;
  const drawH = natH * scale;
  const drawX = boxX + (boxW - drawW) / 2;
  const drawY = boxY + (boxH - drawH) / 2;
  ctx.drawImage(img, drawX, drawY, drawW, drawH);
}

export async function generateOfficialLetterPdfBlob(
  letter: OfficialLetterRecord
): Promise<Blob> {
  const DPI_SCALE = 3; // 1788 x 2526 crisp A4
  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready.catch(() => {});
  }

  const bgImg = await loadImageElement("/Letterhead/Blank%20lettehead.svg");
  const bgNoSigImg = await loadImageElement(
    "/Letterhead/Blank%20lettehead%20no%20signatures.svg"
  );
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
  const stampImg = letter.includeStamp
    ? await loadImageElement("/Letterhead/stamp.svg").catch(() => null)
    : null;

  const bodyBlocks = extractBodyBlocks(letter.bodyHtml);
  const measureCanvas = document.createElement("canvas");
  const mCtx = measureCanvas.getContext("2d")!;

  const BODY_FONT_SIZE = 10.6;
  const BODY_LINE_H = 15.688; // 10.6 * 1.48 (matches LetterheadSheet.tsx)
  const MAX_BODY_W = 516;
  const FIRST_PAGE_BODY_TOP = 266;
  const NEXT_PAGE_BODY_TOP = 170;
  const MAX_BODY_BOTTOM_WITH_SIG = 586; // matches LetterheadSheet.tsx (268 + 318)
  const MAX_BODY_BOTTOM_NO_SIG = 692; // matches LetterheadSheet.tsx (268 + 425)

  const allItems: PageItem[] = [];
  for (const block of bodyBlocks) {
    if (block.kind === "table") {
      const { table } = block;
      const padX = table.bordered ? 6 : 4;
      const padY = table.bordered ? 3.5 : 1.5;
      const colWidths = computeTableColumnWidths(
        mCtx,
        table,
        BODY_FONT_SIZE,
        MAX_BODY_W,
        padX
      );

      table.rows.forEach((row, rIdx) => {
        let colCursor = 0;
        let maxLines = 1;
        const wrappedCells: WrappedTableCell[] = row.cells.map((cell) => {
          let cellW = 0;
          for (let c = 0; c < cell.colSpan; c++) {
            cellW += colWidths[colCursor + c] ?? 0;
          }
          colCursor += cell.colSpan;
          const innerW = Math.max(16, cellW - padX * 2);
          const wrapped = wrapRunsToLines(mCtx, cell.runs, BODY_FONT_SIZE, innerW);
          maxLines = Math.max(maxLines, wrapped.length);
          return {
            lines: wrapped,
            colSpan: cell.colSpan,
            isHeader: cell.isHeader,
          };
        });

        const isLastRow = rIdx === table.rows.length - 1;
        allItems.push({
          kind: "tableRow",
          cells: wrappedCells,
          colWidths,
          bordered: table.bordered,
          isHeader: row.isHeader,
          padX,
          padY,
          height: maxLines * BODY_LINE_H + padY * 2,
          extraGapAfter: isLastRow ? block.gapAfter : 0,
        });
      });
    } else {
      const wrapped = wrapRunsToLines(mCtx, block.runs, BODY_FONT_SIZE, MAX_BODY_W);
      wrapped.forEach((lineRuns, i) => {
        const isLastLineOfPara = i === wrapped.length - 1;
        allItems.push({
          kind: "line",
          runs: lineRuns,
          height: BODY_LINE_H,
          extraGapAfter: isLastLineOfPara ? block.gapAfter : 0,
        });
      });
    }
  }

  function measureItemsHeight(items: PageItem[]): number {
    let h = 0;
    for (let i = 0; i < items.length; i++) {
      h += items[i].height;
      if (i < items.length - 1) {
        h += items[i].extraGapAfter;
      }
    }
    return h;
  }

  const pagesItems: PageItem[][] = [];
  const totalBodyHeight = measureItemsHeight(allItems);
  const firstPageMaxWithSig = MAX_BODY_BOTTOM_WITH_SIG - FIRST_PAGE_BODY_TOP; // 320px
  const firstPageMaxNoSig = MAX_BODY_BOTTOM_NO_SIG - FIRST_PAGE_BODY_TOP; // 426px
  const nextPageMaxWithSig = MAX_BODY_BOTTOM_WITH_SIG - NEXT_PAGE_BODY_TOP; // 416px
  const nextPageMaxNoSig = MAX_BODY_BOTTOM_NO_SIG - NEXT_PAGE_BODY_TOP; // 522px

  if (allItems.length === 0 || totalBodyHeight <= firstPageMaxWithSig) {
    pagesItems.push(allItems);
  } else {
    let curPage: PageItem[] = [];
    let curHeight = 0;
    let pageIndex = 0;

    for (const item of allItems) {
      const limit = pageIndex === 0 ? firstPageMaxNoSig : nextPageMaxNoSig;
      const nextHeight =
        curPage.length === 0
          ? item.height
          : curHeight + curPage[curPage.length - 1].extraGapAfter + item.height;

      if (curPage.length > 0 && nextHeight > limit) {
        pagesItems.push(curPage);
        curPage = [item];
        curHeight = item.height;
        pageIndex += 1;
      } else {
        curPage.push(item);
        curHeight = nextHeight;
      }
    }

    if (curPage.length > 0) {
      const lastLimit =
        pagesItems.length === 0 ? firstPageMaxWithSig : nextPageMaxWithSig;
      if (curPage.length > 1 && curHeight > lastLimit) {
        const last = curPage.pop()!;
        pagesItems.push(curPage);
        pagesItems.push([last]);
      } else {
        pagesItems.push(curPage);
      }
    }
  }

  const pdfDoc = await PDFDocument.create();
  const totalPages = pagesItems.length;

  for (let pIdx = 0; pIdx < totalPages; pIdx++) {
    const canvas = document.createElement("canvas");
    canvas.width = A4_WIDTH * DPI_SCALE;
    canvas.height = A4_HEIGHT * DPI_SCALE;
    const ctx = canvas.getContext("2d")!;
    ctx.scale(DPI_SCALE, DPI_SCALE);

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, A4_WIDTH, A4_HEIGHT);
    const isLastPage = pIdx === totalPages - 1;
    ctx.drawImage(isLastPage ? bgImg : bgNoSigImg, 0, 0, A4_WIDTH, A4_HEIGHT);

    // Ref & Date (matches CSS top: 126px)
    ctx.fillStyle = "#141414";
    ctx.font = "500 10.5px Inter, Arial, sans-serif";
    ctx.fillText(letter.referenceNumber || "101-NSUE-26/27", 59, 136);
    ctx.font = "500 10.2px Inter, Arial, sans-serif";
    ctx.fillText(formatOfficialLetterDate(letter.letterDate), 456, 136);

    if (pIdx === 0) {
      // Freeform Recipient Block — preserves <br>, wrapping, bold/italic/underline
      const recipientParas = extractBodyBlocks(letter.recipientName || "");
      let recY = 186.6; // top: 176px + 10.6px baseline
      ctx.fillStyle = "#141414";
      for (let rIdx = 0; rIdx < recipientParas.length; rIdx++) {
        const rp = recipientParas[rIdx];
        if (rp.kind === "table") continue;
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

    // Body lines & tables (matches CSS top: 266px on page 1, 170px on continuation pages)
    let cursorY = pIdx === 0 ? FIRST_PAGE_BODY_TOP : NEXT_PAGE_BODY_TOP;
    const pageItems = pagesItems[pIdx];
    for (let i = 0; i < pageItems.length; i++) {
      const item = pageItems[i];
      if (item.kind === "tableRow") {
        let cellX = 40;
        let colCursor = 0;
        for (const cell of item.cells) {
          let cellW = 0;
          for (let c = 0; c < cell.colSpan; c++) {
            cellW += item.colWidths[colCursor + c] ?? 0;
          }
          colCursor += cell.colSpan;

          if (item.bordered) {
            if (item.isHeader || cell.isHeader) {
              ctx.fillStyle = "#f4f5f2";
              ctx.fillRect(cellX, cursorY, cellW, item.height);
            }
            ctx.strokeStyle = "#d0d0cb";
            ctx.lineWidth = 0.75;
            ctx.strokeRect(cellX, cursorY, cellW, item.height);
          }

          ctx.fillStyle = item.isHeader || cell.isHeader ? "#111111" : "#181818";
          let textY = cursorY + item.padY + BODY_FONT_SIZE + 1;
          for (const cLine of cell.lines) {
            drawRunsLine(ctx, cLine, cellX + item.padX, textY, BODY_FONT_SIZE);
            textY += BODY_LINE_H;
          }
          cellX += cellW;
        }
      } else {
        ctx.fillStyle = "#181818";
        drawRunsLine(ctx, item.runs, 40, cursorY + BODY_FONT_SIZE, BODY_FONT_SIZE);
      }

      cursorY += item.height;
      if (i < pageItems.length - 1) {
        cursorY += item.extraGapAfter;
      }
    }

    // Signatures & Stamp on final page (exact match to LetterheadSheet.tsx)
    if (pIdx === totalPages - 1) {
      if (letter.includeStamp && stampImg) {
        drawStampImageCentered(ctx, stampImg, 180, 598, 104, 67);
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
