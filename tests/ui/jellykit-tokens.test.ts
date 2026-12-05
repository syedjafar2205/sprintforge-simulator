import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const rootDir = path.resolve(__dirname, "../..");
const globalsCssPath = path.join(rootDir, "src/app/globals.css");
const uiPrimitivesPath = path.join(rootDir, "src/components/jellykit/ui.tsx");

function normalizeCss(css: string): string {
  return css.replace(/\s*:\s*/g, ":").replace(/\s+/g, " ");
}

describe("Jellykit design system tokens", () => {
  it("defines exact light and dark mode CSS custom properties in globals.css", () => {
    const rawCss = fs.readFileSync(globalsCssPath, "utf8");
    const css = normalizeCss(rawCss);

    expect(css).toContain("--paper:#eee9df");
    expect(css).toContain("--surface:#f8f5ee");
    expect(css).toContain("--ink:#2b2a27");
    expect(css).toContain("--shadow-color:#3a3833");
    expect(css).toContain("--bw:2px");
    expect(css).toContain("--sh:4px 4px 0 var(--shadow-color)");

    const paletteTokens = [
      "--blue:#8196f5",
      "--coral:#fa9387",
      "--acid:#c9f07a",
      "--yellow:#fadd7c",
      "--lavender:#c9bcf5",
      "--pink:#faaccf",
      "--mint:#8be4b6",
      "--orange:#fab775",
      "--cyan:#7cdbe4",
    ];
    for (const token of paletteTokens) {
      expect(css).toContain(token);
    }

    expect(rawCss).toMatch(/html\[data-theme=["']?dark["']?\]/);
    expect(css).toContain("--paper:#1b1b1a");
    expect(css).toContain("--surface:#232321");
    expect(css).toContain("--ink:#f5f2ea");
    expect(css).toContain("--shadow-color:#000000");
  });

  it("defines Jellykit tactile utility classes in globals.css", () => {
    const rawCss = fs.readFileSync(globalsCssPath, "utf8");

    const requiredClasses = [
      ".card",
      ".card-flat",
      ".card-accent",
      ".card-ink",
      ".press",
      ".btn",
      ".btn-lg",
      ".btn-primary",
      ".label",
      ".headline",
      ".display",
      ".mark",
    ];
    for (const cls of requiredClasses) {
      expect(rawCss).toContain(cls);
    }
  });

  it("exports Button, Card, Mark, Label, Input, and ThemeToggle primitives", async () => {
    expect(fs.existsSync(uiPrimitivesPath)).toBe(true);
    const ui = await import("@/components/jellykit/ui");
    expect(ui.Button).toBeDefined();
    expect(ui.Card).toBeDefined();
    expect(ui.Mark).toBeDefined();
    expect(ui.Label).toBeDefined();
    expect(ui.Input).toBeDefined();
    expect(ui.ThemeToggle).toBeDefined();
  });
});
