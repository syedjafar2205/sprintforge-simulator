import type { Metadata, Viewport } from "next";
import React, { Suspense } from "react";
import { ScreenLoaderProvider } from "../components/jellykit/ScreenLoader";
import GlobalLoading from "./loading";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? "https://roleloop.in"
  ),
  title: "RoleLoop · 100-Project Company Simulator & Verified Engineering Proof",
  description:
    "RoleLoop: 100-Project, 14-Role engineering company simulator with mandatory role rotation, browser IDE, campus anti-cheat, and verified proof-of-work portfolios.",
  alternates: {
    canonical: "/",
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
