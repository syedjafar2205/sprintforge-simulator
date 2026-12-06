import type { Metadata, Viewport } from "next";
import React, { Suspense } from "react";
import { ScreenLoaderProvider } from "../components/jellykit/ScreenLoader";
import GlobalLoading from "./loading";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? "https://roleloop.in"
  ),
  title: "RoleLoop — Learn Java, Python & SQL by Building Real Apps",
  description:
    "Learn Java, Python, SQL & System Design with simple step-by-step animations, live coding labs, mock interviews & real team projects.",
  keywords: [
    "learn java visually",
    "learn python interactive",
    "learn sql animations",
    "system design for beginners",
    "coding playground online",
    "interview prep for students",
  ],
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "32x32" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    shortcut: "/favicon.ico",
    apple: "/apple-icon",
  },
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "RoleLoop — Learn Java, Python & SQL Visually",
    description:
      "Understand how code, databases, and backend systems actually work with colorful step-by-step animations, live code consoles & real team projects.",
    url: "/",
    siteName: "RoleLoop",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "RoleLoop — Visual Coding Labs & Real Projects for Students",
    description:
      "Learn Java, Python, SQL & System Design in plain human English with interactive animations and a zero-setup coding playground.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8f5ee" },
    { media: "(prefers-color-scheme: dark)", color: "#232321" },
  ],
};

const themeInitScript = `
(function() {
  try {
    var saved = localStorage.getItem('jellykit-theme');
    if (saved === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark');
    }
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-dvh antialiased">
        <Suspense fallback={<GlobalLoading />}>
          <ScreenLoaderProvider>{children}</ScreenLoaderProvider>
        </Suspense>
      </body>
    </html>
  );
}
