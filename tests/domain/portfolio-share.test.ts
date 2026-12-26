import { describe, expect, it } from "vitest";
import {
  buildGitHubBundleFiles,
  buildLinkedInShareUrl,
  buildPortfolioShareUrl,
} from "../../src/domain/portfolio-share";

describe("Verified Portfolio Sharing & GitHub Bundle Export", () => {
  it("builds sanitized public portfolio URLs and LinkedIn share intents", () => {
    expect(buildPortfolioShareUrl("priya_strict")).toBe(
      "https://www.roleloop.in/portfolio/priya_strict"
    );
    expect(buildPortfolioShareUrl("  rahul dev ", "https://www.roleloop.in/")).toBe(
      "https://www.roleloop.in/portfolio/rahul%20dev"
    );

    const linkedInUrl = buildLinkedInShareUrl({
      username: "priya_strict",
      projectTitle: "ShopFast Commerce",
      atsScore: 92,
    });
    expect(linkedInUrl).toContain("https://www.linkedin.com/feed/?shareActive=true&text=");
    expect(decodeURIComponent(linkedInUrl)).toContain("ShopFast Commerce");
    expect(decodeURIComponent(linkedInUrl)).toContain("92/100");
    expect(decodeURIComponent(linkedInUrl)).toContain("https://www.roleloop.in/portfolio/priya_strict");
  });

  it("generates README.md, VERIFIED_PROOF.json, and deliverable summary files for GitHub upload", () => {
    const files = buildGitHubBundleFiles({
      username: "priya_strict",
      studentName: "Priya Nair",
      projectTitle: "UPI PulseGuard",
      atsScore: 88,
      verificationHash: "RL-991A",
      resumeBullets: ["Implemented atomic integer-paise UPI ledger guard."],
      deliverables: [
        {
          day: 1,
          roleName: "Backend Engineer",
          taskTitle: "Prevent double-debit race",
          notes: "Added idempotency key and unit test proof.",
          score: 94,
        },
      ],
    });

    expect(Object.keys(files)).toEqual(
      expect.arrayContaining(["README.md", "VERIFIED_PROOF.json", "deliverables/SUMMARY.md"])
    );
    expect(files["README.md"]).toContain("UPI PulseGuard");
    expect(files["README.md"]).toContain("Priya Nair");
    expect(files["README.md"]).toContain("88/100");
    expect(files["README.md"]).toContain("Implemented atomic integer-paise UPI ledger guard.");

    const proof = JSON.parse(files["VERIFIED_PROOF.json"]) as Record<string, unknown>;
    expect(proof.platform).toBe("RoleLoop");
    expect(proof.verificationHash).toBe("RL-991A");
    expect(files["deliverables/SUMMARY.md"]).toContain("Prevent double-debit race");
  });
});
