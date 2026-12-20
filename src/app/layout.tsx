import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { ToastProvider } from "@/components/ui";
import { SITE_URL, absoluteUrl } from "@/lib/public/site-url";
import "@/styles/globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
};

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "NSUE — Nigerian Students' Union in Egypt",
    template: "%s | NSUE",
  },
  description:
    "Official website of NSUE (Nigerian Students' Union in Egypt). Student welfare support, academic guides, upcoming events, news, and campus chapters across Egypt.",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon-48x48.png", type: "image/png", sizes: "48x48" },
      { url: "/icon-96x96.png", type: "image/png", sizes: "96x96" },
      { url: "/assets/website/nsue-logo-192.png", type: "image/png", sizes: "192x192" },
      { url: "/assets/website/nsue-logo.png", type: "image/png", sizes: "512x512" },
    ],
    shortcut: [{ url: "/favicon.ico" }],
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  },
  keywords: [
    "NSUE",
    "Nigerian Students' Union in Egypt",
    "Nigerian Students Union Egypt",
    "Nigerian students in Egypt",
    "NSUE Egypt",
    "NSUE website",
    "Nigerian student welfare Cairo",
    "Al-Azhar Nigerian students",
    "Ain Shams Nigerian students",
    "Mansoura Nigerian students",
    "NSUE student portal",
    "Nigerian students community Egypt",
  ],
  authors: [{ name: "Nigerian Students' Union in Egypt (NSUE)" }],
  creator: "Nigerian Students' Union in Egypt (NSUE)",
  publisher: "Nigerian Students' Union in Egypt (NSUE)",
  category: "Education",
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: SITE_URL,
    siteName: "NSUE — Nigerian Students' Union in Egypt",
    title: "NSUE — Nigerian Students' Union in Egypt",
    description:
      "Official website, student portal, welfare support, academic guides, events, and news for Nigerian students across Egypt.",
    images: [
      {
        url: "/assets/website/nsue-logo.png",
        width: 512,
        height: 512,
        alt: "Nigerian Students' Union in Egypt (NSUE) Logo",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "NSUE — Nigerian Students' Union in Egypt",
    description:
      "Official website, welfare support, events, and news for Nigerian students across Egypt.",
    images: ["/assets/website/nsue-logo.png"],
  },
};

const STRUCTURED_DATA_JSON_LD = [
  {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: "Nigerian Students' Union in Egypt (NSUE)",
    alternateName: ["NSUE", "NSUE Egypt"],
    url: SITE_URL,
    logo: {
      "@type": "ImageObject",
      url: absoluteUrl("/assets/website/nsue-logo.png"),
      width: 512,
      height: 512,
    },
    image: absoluteUrl("/assets/website/nsue-logo.png"),
    email: "nsue.secretariat@gmail.com",
    description:
      "The official representative union for Nigerian students across universities and chapters in Egypt.",
    areaServed: {
      "@type": "Country",
      name: "Egypt",
    },
    sameAs: [
      "https://twitter.com/nsue_egypt",
      "https://www.instagram.com/nsue_egypt",
    ],
  },
  {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    name: "NSUE — Nigerian Students' Union in Egypt",
    alternateName: "NSUE",
    url: SITE_URL,
    publisher: { "@id": `${SITE_URL}/#organization` },
    potentialAction: {
      "@type": "SearchAction",
      target: `${SITE_URL}/help?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  },
];

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <head>
        <link
          rel="preload"
          href="/fonts/DieGrotesk-Var.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/fonts/NotionInter-Regular.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
      </head>
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA_JSON_LD) }}
        />
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
