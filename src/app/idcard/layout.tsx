import type { Metadata } from "next";
import { Cairo, Montserrat, Prosto_One } from "next/font/google";

const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-id-montserrat",
  display: "swap",
});

const prostoOne = Prosto_One({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-id-prosto",
  display: "swap",
});

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-id-cairo",
  display: "swap",
});

export const metadata: Metadata = {
  title: "NSUE ID Card Portal",
  description: "Official Nigerian Students' Union in Egypt ID Card application and executive portal.",
};

export default function IdCardSectionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div
      className={`${montserrat.variable} ${prostoOne.variable} ${cairo.variable} min-h-dvh`}
    >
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
