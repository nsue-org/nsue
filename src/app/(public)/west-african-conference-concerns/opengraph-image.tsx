import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";

export const runtime = "nodejs";
export const alt =
  "NSUE and Al-Azhar — West African Students' Conference 2026";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

async function loadLogoDataUrl(filename: string): Promise<string> {
  const filePath = path.join(process.cwd(), "public", "assets", "website", filename);
  const buffer = await readFile(filePath);
  return `data:image/png;base64,${buffer.toString("base64")}`;
}

export default async function OpenGraphImage() {
  const [nsueLogo, azharLogo] = await Promise.all([
    loadLogoDataUrl("nsue-logo.png"),
    loadLogoDataUrl("Al-Azhar-logo.png"),
  ]);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#ffffff",
          padding: "56px 72px",
          gap: "32px",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "44px",
          }}
        >
          <img
            src={nsueLogo}
            alt="NSUE"
            style={{
              height: "210px",
              width: "auto",
              objectFit: "contain",
            }}
          />
          <span
            style={{
              fontSize: "64px",
              fontWeight: 300,
              color: "#78736f",
              lineHeight: 1,
            }}
          >
            ×
          </span>
          <img
            src={azharLogo}
            alt="Al-Azhar"
            style={{
              height: "210px",
              width: "auto",
              objectFit: "contain",
            }}
          />
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            borderRadius: "9999px",
            backgroundColor: "#eef6f1",
            color: "#006837",
            padding: "10px 24px",
            fontSize: "24px",
            fontWeight: 600,
          }}
        >
          West African Students&apos; Conference · 22 December 2026
        </div>

        <div
          style={{
            display: "flex",
            textAlign: "center",
            fontSize: "40px",
            fontWeight: 700,
            color: "#191918",
            lineHeight: 1.25,
            maxWidth: "960px",
          }}
        >
          Submit Your Concerns to Be Raised at the West African Students&apos;
          Conference 2026
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
