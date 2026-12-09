import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { SITE_URL } from "@/lib/api";

const siteUrl = process.env.AURALX_URL || SITE_URL || "https://auralx.app";

export const metadata: Metadata = {
  title: "AuralX — Music, ad-free",
  description: "AuralX is an Apple-Music-style streaming app with a built-in ad blocker, background play, sleep timer and Jams. Install it as a PWA or grab the APK.",
  applicationName: "AuralX",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "AuralX",
  },
  metadataBase: new URL(siteUrl),
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    apple: "/icon.svg",
  },
  manifest: "/manifest.webmanifest",
  openGraph: {
    title: "AuralX — Music, ad-free",
    description: "Installable PWA with background play and a built-in ad blocker.",
    type: "website",
    siteName: "AuralX",
  },
};

export const viewport: Viewport = {
  themeColor: "#0f0f14",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  userScalable: false,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-[#0f0f14] text-white antialiased">
        {children}
      </body>
    </html>
  );
}
