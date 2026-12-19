import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Manrope } from "next/font/google";
import "./globals.css";
import { siteName, siteUrl } from "@/lib/env";

const display = Bricolage_Grotesque({
  variable: "--font-display",
  subsets: ["latin"],
  display: "swap",
  weight: ["500", "600", "700", "800"],
});

const body = Manrope({
  variable: "--font-body",
  subsets: ["latin"],
  display: "swap",
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Speed Repas — Commandez vos plats préférés à Ouagadougou",
    template: "%s · Speed Repas",
  },
  description:
    "Pizzas, burgers, sandwichs, poulet et desserts généreux préparés à la commande. Commandez en ligne chez Speed Repas et faites-vous livrer à Ouagadougou.",
  applicationName: siteName,
  keywords: [
    "Speed Repas",
    "restaurant Ouagadougou",
    "livraison de repas Ouaga",
    "commander pizza Ouagadougou",
    "burger Ouagadougou",
  ],
  authors: [{ name: "Speed Repas" }],
  openGraph: {
    type: "website",
    locale: "fr_BF",
    siteName,
    title: "Speed Repas — Le goût qui arrive avant la faim",
    description:
      "Commandez vos plats préférés en quelques secondes et faites-vous livrer à Ouagadougou.",
    images: [{ url: "/images/food/hero-pizza.jpg", width: 1400, height: 933, alt: "Pizza Speed Repas" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Speed Repas — Le goût qui arrive avant la faim",
    description: "Commandez vos plats préférés et faites-vous livrer à Ouagadougou.",
    images: ["/images/food/hero-pizza.jpg"],
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: "/favicon.svg",
    apple: "/favicon.svg",
  },
  appleWebApp: {
    capable: true,
    title: "Speed Repas",
    statusBarStyle: "default",
  },
  formatDetection: {
    telephone: false,
    address: false,
    email: false,
  },
};

export const viewport: Viewport = {
  themeColor: "#fbf6ee",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  colorScheme: "light",
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${display.variable} ${body.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
