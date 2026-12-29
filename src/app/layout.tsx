import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import React, { Suspense } from "react";
import { ScreenLoaderProvider } from "../components/roleloop/ScreenLoader";
import { PwaInstallPrompt } from "../components/roleloop/PwaInstallPrompt";
import { CookieConsentBanner } from "../components/roleloop/CookieConsentBanner";
import { PersistentVoiceTeacher } from "../components/roleloop/PersistentVoiceTeacher";
import GlobalLoading from "./loading";
import { buildRoleLoopOrganizationGraph } from "../lib/brand";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800", "900"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono",
  display: "swap",
});

const organizationJsonLd = buildRoleLoopOrganizationGraph();

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.roleloop.in"
  ),
  applicationName: "RoleLoop",
  title: "RoleLoop — Learn in a Real Work Environment",
  description:
    "Start from zero and learn software development by working through realistic projects and team workflows in a simulated workplace.",
  keywords: [
    "RoleLoop",
    "RoleLoop.in",
    "RoleLoop coding simulator",
    "learn software development",
    "simulated tech workplace",
    "learn java visually",
    "learn python interactive",
    "learn sql animations",
    "system design for beginners",
    "coding playground online",
  ],
  authors: [{ name: "RoleLoop", url: "https://www.roleloop.in" }],
  creator: "RoleLoop",
  publisher: "RoleLoop",
  icons: {
    icon: [
      { url: "/favicon-96x96.png", type: "image/png", sizes: "96x96" },
      { url: "/favicon-48x48.png", type: "image/png", sizes: "48x48" },
      { url: "/favicon-192x192.png", type: "image/png", sizes: "192x192" },
      { url: "/favicon-512x512.png", type: "image/png", sizes: "512x512" },
      { url: "/favicon.ico", sizes: "48x48 32x32 16x16" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    shortcut: "/favicon.ico",
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
      {
        url: "/apple-touch-icon-precomposed.png",
        sizes: "180x180",
        type: "image/png",
      },
      { url: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  },
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "RoleLoop",
  },
  alternates: {
    canonical: "https://www.roleloop.in/",
  },
  openGraph: {
    title: "RoleLoop — Learn in a Real Work Environment",
    description:
      "Start from zero and learn software development by working through realistic projects and team workflows in a simulated workplace.",
    url: "https://www.roleloop.in/",
    siteName: "RoleLoop",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "RoleLoop — Learn in a Real Work Environment",
    description:
      "Start from zero and learn software development by working through realistic projects and team workflows in a simulated workplace.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#1a1c33" },
  ],
};

const themeInitScript = `
(function() {
  try {
    var saved = localStorage.getItem('roleloop-theme');
    var color = '#ffffff';
    if (saved === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark');
      color = '#1a1c33';
    }
    var metas = document.querySelectorAll('meta[name="theme-color"]');
    for (var i = 0; i < metas.length; i++) {
      metas[i].setAttribute('content', color);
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
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(organizationJsonLd).replace(/</g, "\\u003c"),
          }}
        />
      </head>
      <body className="min-h-dvh antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[200] focus:rounded-[var(--r-sm)] focus:border-2 focus:border-[var(--ink)] focus:bg-[var(--accent)] focus:px-4 focus:py-2 focus:text-xs focus:font-extrabold focus:text-[var(--accent-fg)] focus:shadow-[var(--sh-sm)] focus:outline-none"
        >
          Skip to main content
        </a>
        <Suspense fallback={<GlobalLoading />}>
          <ScreenLoaderProvider>{children}</ScreenLoaderProvider>
        </Suspense>
        <CookieConsentBanner />
        <PwaInstallPrompt />
        <PersistentVoiceTeacher />
      </body>
    </html>
  );
}
