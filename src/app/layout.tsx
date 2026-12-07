import type { Metadata, Viewport } from "next";
import { DM_Sans, Manrope } from "next/font/google";
import "./globals.css";

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-dm-sans",
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-manrope",
  display: "swap",
});

function getSiteUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : "http://localhost:3000");
  return raw.replace(/\/$/, "");
}

const siteUrl = getSiteUrl();
const title = "Soirée d’intégration 2026–2027 · AEEMT-FSS";
const description =
  "Soirée d’intégration AEEMT-FSS 2026–2027 — Dimanche 27 décembre 2026 à 14h00 à la Maison du bien-être, Djidjolé (Lomé, Togo). Passes dès 5 000 FCFA. Une communauté, une famille, une histoire à écrire ensemble.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: title,
    template: "%s · AEEMT-FSS",
  },
  description,
  keywords: [
    "AEEMT-FSS",
    "AEEMT Togo",
    "Soirée d'intégration 2026-2027",
    "FSS-UL",
    "Université de Lomé",
    "Maison du bien-être Djidjolé",
    "Djidjolé",
    "Lomé",
    "Togo",
    "Pass soirée d'intégration",
  ],
  authors: [{ name: "AEEMT — Sous-section FSS-UL" }],
  creator: "AEEMT-FSS",
  publisher: "AEEMT-FSS",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "fr_FR",
    url: "/",
    siteName: "AEEMT-FSS · Soirée d’intégration 2026–2027",
    title,
    description,
    images: [
      {
        url: "/assets/retro/groupe-mixte.jpg",
        width: 1200,
        height: 800,
        alt: "Soirée d’intégration AEEMT-FSS 2026–2027",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: ["/assets/retro/groupe-mixte.jpg"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export const viewport: Viewport = {
  themeColor: "#fbf8f4",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" className={`${dmSans.variable} ${manrope.variable}`}>
      <body>{children}</body>
    </html>
  );
}
