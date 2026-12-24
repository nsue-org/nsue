import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export interface PrintSheetCardItem {
  reference_code: string;
  name_english: string;
  name_arabic?: string | null;
  university: string;
  faculty?: string | null;
  department?: string | null;
  membership_tier: "normal" | "honorary";
  passport_last4?: string | null;
  merch_summary?: string;
  photo_bytes?: Uint8Array | null;
  photo_mime?: string | null;
}

function safeWinAnsi(text: string): string {
  // Standard pdf-lib Helvetica only supports WinAnsi characters.
  return text.replace(/[^\x20-\x7E\xA0-\xFF]/g, "").trim();
}

export async function buildIdCardBatchPdf(
  batchCode: string,
  cards: PrintSheetCardItem[]
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  // A4 Portrait (595.28 x 841.89 pt) — 2 columns x 4 rows = 8 CR80-like cards per page
  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const marginX = 34;
  const topHeader = 64;
  const gapX = 19;
  const gapY = 18;
  const cardW = (pageWidth - marginX * 2 - gapX) / 2; // ~254 pt
  const cardH = 162;

  const cardsPerPage = 8;
  const totalPages = Math.max(1, Math.ceil(cards.length / cardsPerPage));

  for (let p = 0; p < totalPages; p++) {
    const page = pdfDoc.addPage([pageWidth, pageHeight]);

    // Header
    page.drawText(safeWinAnsi(`NSUE ID Card Print Batch — ${batchCode}`), {
      x: marginX,
      y: pageHeight - 36,
      size: 13,
      font: fontBold,
      color: rgb(0.05, 0.25, 0.16),
    });
    page.drawText(
      safeWinAnsi(`Page ${p + 1} of ${totalPages}  •  ${cards.length} Card(s)`),
      {
        x: pageWidth - marginX - 150,
        y: pageHeight - 36,
        size: 9,
        font: fontRegular,
        color: rgb(0.4, 0.4, 0.4),
      }
    );

    const slice = cards.slice(p * cardsPerPage, (p + 1) * cardsPerPage);
    for (let i = 0; i < slice.length; i++) {
      const card = slice[i];
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = marginX + col * (cardW + gapX);
      const y = pageHeight - topHeader - (row + 1) * cardH - row * gapY;

      const isHonorary = card.membership_tier === "honorary";
      const bandColor = isHonorary
        ? rgb(0.76, 0.59, 0.12) // Gold for Honorary
        : rgb(0.0, 0.53, 0.32); // NSUE Emerald for Normal
      const cardBg = isHonorary
        ? rgb(0.995, 0.985, 0.945)
        : rgb(1, 1, 1);

      // Card border
      page.drawRectangle({
        x,
        y,
        width: cardW,
        height: cardH,
        color: cardBg,
        borderColor: isHonorary ? rgb(0.76, 0.59, 0.12) : rgb(0.8, 0.84, 0.82),
        borderWidth: isHonorary ? 1.5 : 0.8,
      });

      // Top colored band
      page.drawRectangle({
        x,
        y: y + cardH - 30,
        width: cardW,
        height: 30,
        color: bandColor,
      });

      page.drawText("NIGERIAN STUDENTS' UNION IN EGYPT", {
        x: x + 10,
        y: y + cardH - 18,
        size: 7.4,
        font: fontBold,
        color: rgb(1, 1, 1),
      });

      page.drawText(isHonorary ? "HONORARY" : "MEMBER", {
        x: x + cardW - (isHonorary ? 54 : 42),
        y: y + cardH - 18,
        size: 7,
        font: fontBold,
        color: rgb(1, 1, 1),
      });

      // Photo frame
      const photoX = x + 10;
      const photoY = y + 42;
      const photoW = 66;
      const photoH = 78;

      page.drawRectangle({
        x: photoX,
        y: photoY,
        width: photoW,
        height: photoH,
        color: rgb(0.95, 0.96, 0.95),
        borderColor: bandColor,
        borderWidth: 0.75,
      });

      if (card.photo_bytes && card.photo_bytes.length > 0) {
        try {
          const isPng =
            card.photo_mime === "image/png" ||
            (card.photo_bytes[0] === 0x89 && card.photo_bytes[1] === 0x50);
          const embedded = isPng
            ? await pdfDoc.embedPng(card.photo_bytes)
            : await pdfDoc.embedJpg(card.photo_bytes);
          page.drawImage(embedded, {
            x: photoX + 1,
            y: photoY + 1,
            width: photoW - 2,
            height: photoH - 2,
          });
        } catch {
          page.drawText("PHOTO", {
            x: photoX + 18,
            y: photoY + 36,
            size: 7.5,
            font: fontRegular,
            color: rgb(0.55, 0.55, 0.55),
          });
        }
      } else {
        page.drawText("PHOTO", {
          x: photoX + 18,
          y: photoY + 36,
          size: 7.5,
          font: fontRegular,
          color: rgb(0.55, 0.55, 0.55),
        });
      }

      // Text details column
      const textX = photoX + photoW + 10;
      const maxChars = 28;
      const engName = safeWinAnsi(card.name_english).slice(0, maxChars);
      const uni = safeWinAnsi(card.university).slice(0, 32);
      const facDept = safeWinAnsi(
        [card.faculty, card.department].filter(Boolean).join(" / ")
      ).slice(0, 34);

      page.drawText(engName || "Member", {
        x: textX,
        y: y + 108,
        size: 10.2,
        font: fontBold,
        color: rgb(0.1, 0.12, 0.11),
      });

      page.drawText(uni, {
        x: textX,
        y: y + 92,
        size: 7.6,
        font: fontBold,
        color: rgb(0.25, 0.3, 0.28),
      });

      if (facDept) {
        page.drawText(facDept, {
          x: textX,
          y: y + 79,
          size: 6.9,
          font: fontRegular,
          color: rgb(0.38, 0.4, 0.39),
        });
      }

      page.drawText(safeWinAnsi(`ID: ${card.reference_code}`), {
        x: textX,
        y: y + 58,
        size: 7.8,
        font: fontBold,
        color: bandColor,
      });

      if (card.passport_last4) {
        page.drawText(safeWinAnsi(`PPT: ****${card.passport_last4}`), {
          x: textX,
          y: y + 46,
          size: 6.8,
          font: fontRegular,
          color: rgb(0.42, 0.42, 0.42),
        });
      }

      // Footer strip inside card for printing/packing reference
      page.drawLine({
        start: { x: x + 10, y: y + 32 },
        end: { x: x + cardW - 10, y: y + 32 },
        thickness: 0.5,
        color: rgb(0.84, 0.86, 0.85),
      });

      page.drawText(
        safeWinAnsi(
          isHonorary
            ? "TIER: HONORARY MEMBER  •  HIGH TABLE ACCESS"
            : "TIER: REGULAR MEMBER  •  OFFICIAL NSUE CARD"
        ),
        {
          x: x + 10,
          y: y + 20,
          size: 6.3,
          font: fontBold,
          color: bandColor,
        }
      );

      if (card.merch_summary) {
        page.drawText(safeWinAnsi(`MERCH: ${card.merch_summary}`).slice(0, 56), {
          x: x + 10,
          y: y + 9,
          size: 6.2,
          font: fontRegular,
          color: rgb(0.35, 0.35, 0.35),
        });
      }
    }
  }

  return pdfDoc.save();
}
