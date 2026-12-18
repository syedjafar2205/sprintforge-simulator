import { describe, expect, it } from "vitest";
import { buildUiPreviewSrcdoc } from "../../src/domain/browser-runner";

describe("buildUiPreviewSrcdoc XSS hardening", () => {
  it("escapes </script> breakouts inside JSX preview source and titles without innerHTML", () => {
    const evilSource = `export function ProductCard() {
      const x = "</script><script>alert(1)</script>";
      return <button>Buy</button>;
    }`;
    const html = buildUiPreviewSrcdoc(evilSource, `</script><img src=x onerror=alert(1)>`);

    expect(html).not.toContain("root.innerHTML");
    expect(html).not.toContain("</script><script>alert(1)</script>");
    expect(html).toContain("\\u003c/script>");
    expect(html).toContain("textContent");
  });
});
