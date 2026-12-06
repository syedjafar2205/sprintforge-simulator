import type { Metadata, Viewport } from "next";
import React, { Suspense } from "react";
import { ScreenLoaderProvider } from "../components/jellykit/ScreenLoader";
import GlobalLoading from "./loading";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? "https://roleloop.in"
  ),
  title: "RoleLoop · Practice Real IT Jobs, Coding & Interviews",
  description:
    "Learn coding from basics, solve 120+ Python/Java/SQL interview questions, work in 14 real IT roles in your browser, and graduate with verified proof.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "RoleLoop · Practice Real IT Jobs, Coding & Interviews",
    description:
      "Learn coding from basics, solve 120+ Python/Java/SQL interview questions, work in 14 real IT roles in your browser, and graduate with verified proof.",
    url: "/",
    siteName: "RoleLoop",
    type: "website",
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
