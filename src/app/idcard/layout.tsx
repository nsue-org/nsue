import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "NSUE ID Card Portal",
  description:
    "Official Nigerian Students' Union in Egypt ID Card application and executive portal.",
};

export default function IdCardSectionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div
      className="min-h-dvh"
      style={
        {
          "--font-id-montserrat": '"Montserrat", sans-serif',
          "--font-id-prosto": '"Prosto One", sans-serif',
          "--font-id-cairo": '"Cairo", sans-serif',
        } as React.CSSProperties
      }
    >
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link
        rel="preconnect"
        href="https://fonts.gstatic.com"
        crossOrigin="anonymous"
      />
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800&family=Montserrat:wght@400;500;600;700;800&family=Prosto+One&display=swap"
      />
      <style>{`
        @media print {
          .idcard-no-print {
            display: none !important;
          }
        }
      `}</style>
      {children}
    </div>
  );
}
