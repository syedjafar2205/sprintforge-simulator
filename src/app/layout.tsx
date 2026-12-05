import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "RoleLoop · 100-Project Company Simulator",
  description:
    "RoleLoop: 100-Project, 14-Role engineering company simulator with mandatory role rotation and verified proof-of-work portfolios.",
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
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
