"use client";

import React from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          background: "#f7f8fc",
          color: "#1b1b4b",
          fontFamily:
            'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px",
        }}
      >
        <main
          style={{
            width: "100%",
            maxWidth: "420px",
            background: "#ffffff",
            border: "2px solid #1b1b4b",
            borderRadius: "16px",
            padding: "28px 24px",
            textAlign: "center",
            boxShadow: "0 16px 36px rgba(27, 27, 75, 0.12)",
          }}
        >
          <h1 style={{ margin: "0 0 8px", fontSize: "20px", fontWeight: 800 }}>
            RoleLoop hit an unexpected error
          </h1>
          <p style={{ margin: "0 0 20px", fontSize: "14px", lineHeight: 1.5, color: "#4b5563" }}>
            Your progress is saved. Retry below or return to the home screen.
          </p>
          {error?.digest ? (
            <p style={{ margin: "0 0 16px", fontSize: "11px", fontFamily: "monospace", color: "#6b7280" }}>
              Ref: {error.digest}
            </p>
          ) : null}
          <div style={{ display: "flex", gap: "10px", justifyContent: "center", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => reset()}
              style={{
                minHeight: "42px",
                padding: "0 18px",
                borderRadius: "10px",
                border: "none",
                background: "#4f46e5",
                color: "#ffffff",
                fontWeight: 700,
                fontSize: "14px",
                cursor: "pointer",
              }}
            >
              Try Again
            </button>
            <a
              href="/"
              style={{
                display: "inline-flex",
                alignItems: "center",
                minHeight: "42px",
                padding: "0 18px",
                borderRadius: "10px",
                border: "1.5px solid #cbd5e1",
                background: "#ffffff",
                color: "#1b1b4b",
                fontWeight: 700,
                fontSize: "14px",
                textDecoration: "none",
              }}
            >
              Go Home
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
