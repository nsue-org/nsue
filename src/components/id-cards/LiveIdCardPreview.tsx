"use client";

import React, { useEffect, useRef } from "react";

interface LiveIdCardPreviewProps {
  nameEnglish: string;
  nameArabic?: string;
  university: string;
  faculty?: string;
  department?: string;
  dateOfBirth?: string;
  passportNumber?: string;
  photoPreviewUrl?: string | null;
  photoOffset?: { x: number; y: number };
  showGuides?: boolean;
  tier: "normal" | "honorary";
  referenceCode?: string;
  compact?: boolean;
}

const W = 1011;
const H = 638;

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function shortUni(u: string): string {
  return u.replace(/ University$/i, "").replace(/^The /, "");
}

function maskPassport(p: string): string {
  const c = p.trim();
  if (!c) return "••••••••";
  if (c.length <= 4) return c;
  return `${c.slice(0, 2)}${"•".repeat(Math.max(2, c.length - 4))}${c.slice(-2)}`;
}

export function LiveIdCardPreview({
  nameEnglish,
  nameArabic,
  university,
  faculty,
  department,
  dateOfBirth,
  passportNumber,
  photoPreviewUrl,
  photoOffset,
  showGuides = false,
  tier,
  referenceCode,
  compact = false,
}: LiveIdCardPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isHonorary = tier === "honorary";

  useEffect(() => {
    let cancelled = false;

    const render = async () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // Wait briefly for Montserrat, Prosto One, and Cairo web fonts
      if (typeof document !== "undefined" && document.fonts?.ready) {
        try {
          await document.fonts.ready;
        } catch {
          // continue with available fonts
        }
      }

      const bgSrc = isHonorary
        ? "/assets/id-card-previews/honorary-front-preview.png"
        : "/assets/id-card-previews/member-front-preview.png";

      const [bgImg, photoImg] = await Promise.all([
        loadImage(bgSrc),
        photoPreviewUrl ? loadImage(photoPreviewUrl) : Promise.resolve(null),
      ]);
      if (cancelled) return;

      const rootStyle = getComputedStyle(canvas);
      const montserratFamily =
        rootStyle.getPropertyValue("--font-id-montserrat").trim() || "Montserrat, sans-serif";
      const prostoFamily =
        rootStyle.getPropertyValue("--font-id-prosto").trim() || '"Prosto One", sans-serif';
      const cairoFamily =
        rootStyle.getPropertyValue("--font-id-cairo").trim() || "Cairo, sans-serif";

      ctx.clearRect(0, 0, W, H);

      // 1. Rounded outer clip
      ctx.save();
      drawRoundedRect(ctx, 0, 0, W, H, 38);
      ctx.clip();

      // 2. Real watermarked low-res template background
      if (bgImg) {
        ctx.drawImage(bgImg, 0, 0, W, H);
      } else {
        ctx.fillStyle = isHonorary ? "#FAF8F1" : "#F6F7F6";
        ctx.fillRect(0, 0, W, H);
      }

      // 3. Circular portrait photo inside the exact SVG circle (x=78, y=172, 328x328)
      const cx = 78 + 164;
      const cy = 172 + 164;
      const r = 164;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

      if (photoImg) {
        // Cover crop centered slightly upward for faces, plus user nudge offset
        const scale = Math.max((r * 2) / photoImg.width, (r * 2) / photoImg.height);
        const dw = photoImg.width * scale;
        const dh = photoImg.height * scale;
        const ox = photoOffset?.x ?? 0;
        const oy = photoOffset?.y ?? 0;
        const dx = cx - dw / 2 + ox;
        const dy = cy - dh / 2 - (dh - r * 2) * 0.1 + oy;
        ctx.drawImage(photoImg, dx, dy, dw, dh);

        if (showGuides) {
          ctx.save();
          ctx.strokeStyle = "rgba(0, 135, 81, 0.72)";
          ctx.lineWidth = 2;
          ctx.setLineDash([8, 6]);
          ctx.beginPath();
          // Vertical center line
          ctx.moveTo(cx, cy - r);
          ctx.lineTo(cx, cy + r);
          // Horizontal center line
          ctx.moveTo(cx - r, cy);
          ctx.lineTo(cx + r, cy);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = "rgba(0, 135, 81, 0.85)";
          ctx.beginPath();
          ctx.arc(cx, cy, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      } else {
        ctx.fillStyle = "rgba(6,77,36,0.35)";
        ctx.font = `600 22px ${montserratFamily}`;
        ctx.textAlign = "center";
        ctx.fillText("PHOTO", cx, cy + 8);
      }
      ctx.restore();

      // 4. Student Name (Montserrat Bold, #064D24)
      ctx.textAlign = "left";
      ctx.direction = "ltr";
      ctx.fillStyle = "#064D24";
      const parts = (nameEnglish.trim() || "Your Full Name").split(/\s+/);
      const firstLine = parts.length > 2 ? parts.slice(0, 2).join(" ") : parts[0];
      const secondLine = parts.length > 2 ? parts.slice(2).join(" ") : parts.slice(1).join(" ");

      ctx.font = `700 44px ${montserratFamily}`;
      ctx.fillText(firstLine.slice(0, 20), 465, 255);
      if (secondLine) {
        ctx.fillText(secondLine.slice(0, 22), 465, 302);
      }

      // 5. Tier Badge Pill (MEMBER / HONORARY with Prosto One for Honorary!)
      const pillX = 465;
      const pillY = 322;
      const pillW = isHonorary ? 158 : 142;
      const pillH = 36;
      drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 18);
      ctx.fillStyle = isHonorary ? "#C5A34E" : "#92D03F";
      ctx.fill();

      ctx.textAlign = "center";
      ctx.fillStyle = isHonorary ? "#FFFFFF" : "#064D24";
      ctx.font = isHonorary
        ? `400 18px ${prostoFamily}`
        : `700 19px ${montserratFamily}`;
      ctx.fillText(isHonorary ? "HONORARY" : "MEMBER", pillX + pillW / 2, pillY + 25);

      // 6. ID Code next to badge
      ctx.textAlign = "left";
      ctx.fillStyle = "#064D24";
      ctx.font = `700 22px ${montserratFamily}`;
      ctx.fillText(
        referenceCode ? referenceCode.replace("NSUE-ID-", "NSE: ") : "NSE: PREVIEW",
        pillX + pillW + 14,
        pillY + 26
      );

      // 7. English details column (Montserrat)
      const engRows: Array<[string, string]> = [
        ["Institution: ", university || ""],
        ["Field: ", faculty || ""],
        ["Dept.: ", department || ""],
        ["Academic Year: ", "2026/2027"],
        ["D.O.B.: ", dateOfBirth || ""],
        ["Passport: ", passportNumber ? maskPassport(passportNumber) : ""],
      ];

      let ey = 398;
      for (const [label, val] of engRows) {
        ctx.font = `400 15.5px ${montserratFamily}`;
        ctx.fillStyle = "#064D24";
        ctx.fillText(label, 465, ey);
        const lw = ctx.measureText(label).width;
        ctx.font = `700 15.5px ${montserratFamily}`;
        ctx.fillText(val.slice(0, 22), 465 + lw, ey);
        ey += 26;
      }

      // 8. Arabic details column (Cairo, RTL right-aligned)
      ctx.save();
      ctx.direction = "rtl";
      ctx.textAlign = "right";
      ctx.fillStyle = "#064D24";
      ctx.font = `700 16px ${cairoFamily}`;
      const arLines = [
        `الجامعة: ${shortUni(university || "").slice(0, 18)}`,
        `الاسم: ${(nameArabic?.trim() || "").slice(0, 20)}`,
        `الكلية: ${(faculty || "").slice(0, 18)}`,
        `العام الدراسي: 2026/2027`,
        `ت. الميلاد: ${dateOfBirth || ""}`,
        `رقم الجواز: ${passportNumber ? maskPassport(passportNumber) : ""}`,
      ];
      let ay = 398;
      for (const line of arLines) {
        ctx.fillText(line, 982, ay);
        ay += 26;
      }
      ctx.restore();

      // 9. Flattened top-layer diagonal red watermark baked directly over photo & text!
      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.rotate((-22 * Math.PI) / 180);
      ctx.fillStyle = "rgba(195, 20, 20, 0.25)";
      ctx.font = `800 32px ${montserratFamily}`;
      ctx.textAlign = "center";
      for (let wy = -520; wy <= 520; wy += 170) {
        for (let wx = -700; wx <= 700; wx += 520) {
          ctx.fillText("SAMPLE · NOT FOR PRINT", wx, wy);
        }
      }
      ctx.restore();

      ctx.restore();
    };

    void render();
    return () => {
      cancelled = true;
    };
  }, [
    isHonorary,
    nameEnglish,
    nameArabic,
    university,
    faculty,
    department,
    dateOfBirth,
    passportNumber,
    photoPreviewUrl,
    photoOffset?.x,
    photoOffset?.y,
    showGuides,
    referenceCode,
  ]);

  return (
    <div
      className={`relative mx-auto w-full select-none idcard-no-print ${
        compact ? "max-w-[380px]" : "max-w-[490px]"
      }`}
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
    >
      <canvas
        ref={canvasRef}
        width={W}
        height={H}
        aria-label={`NSUE ${isHonorary ? "Honorary" : "Member"} ID Card preview (watermarked sample)`}
        className="w-full h-auto rounded-[18px] shadow-[0_14px_34px_-16px_rgba(0,0,0,0.28)] pointer-events-none block"
      />
      {/* Transparent interaction shield prevents drag/save gestures */}
      <div
        className="absolute inset-0 z-10 rounded-[18px]"
        aria-hidden="true"
        onContextMenu={(e) => e.preventDefault()}
        onDragStart={(e) => e.preventDefault()}
      />
    </div>
  );
}
