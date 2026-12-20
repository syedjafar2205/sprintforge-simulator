export interface ProofCardCanvasInput {
  studentName: string;
  username: string;
  headline: string;
  subheadline: string;
  statBadges: string[];
  verificationHash?: string;
}

export function buildProofCardCaption(input: ProofCardCanvasInput): string {
  const url = `https://www.roleloop.in/portfolio/${encodeURIComponent(input.username)}`;
  return [
    `${input.headline} on RoleLoop!`,
    `${input.subheadline}`,
    input.statBadges.length > 0 ? input.statBadges.join(" · ") : "",
    input.verificationHash ? `Verified Proof ID: ${input.verificationHash}` : "",
    `Inspect verified portfolio & code proof: ${url}`,
    "#RoleLoop #SoftwareEngineering #PlacementPrep #100DaysOfCode",
  ]
    .filter(Boolean)
    .join("\n");
}

export function buildWhatsAppProofUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/**
 * Generates and downloads a crisp 1200x630 PNG proof card optimized for LinkedIn, WhatsApp & X link previews.
 */
export function downloadShareableProofCardPng(
  input: ProofCardCanvasInput,
  filename = `roleloop-proof-card-${input.username}.png`
): void {
  if (typeof document === "undefined") return;
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Clean RoleLoop Editorial Cream Canvas
  ctx.fillStyle = "#f4f0e6";
  ctx.fillRect(0, 0, 1200, 630);

  // Subtle drop shadow + main card surface
  ctx.fillStyle = "#181816";
  ctx.fillRect(48, 48, 1112, 542);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(36, 36, 1112, 542);
  ctx.strokeStyle = "#181816";
  ctx.lineWidth = 4;
  ctx.strokeRect(36, 36, 1112, 542);

  // Top Accent Bar
  ctx.fillStyle = "#3554f5";
  ctx.fillRect(36, 36, 1112, 14);

  // Brand Tag Pill
  ctx.fillStyle = "#fadd7c";
  ctx.fillRect(84, 86, 330, 44);
  ctx.strokeStyle = "#181816";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(84, 86, 330, 44);
  ctx.fillStyle = "#111111";
  ctx.font = "bold 18px monospace";
  ctx.fillText("ROLELOOP VERIFIED MILESTONE", 102, 115);

  // Verification Hash Pill on Top Right
  if (input.verificationHash) {
    ctx.fillStyle = "#ecfdf5";
    ctx.fillRect(820, 86, 280, 44);
    ctx.strokeStyle = "#12804a";
    ctx.lineWidth = 2;
    ctx.strokeRect(820, 86, 280, 44);
    ctx.fillStyle = "#12804a";
    ctx.font = "bold 17px monospace";
    ctx.fillText(input.verificationHash.slice(0, 22), 838, 115);
  }

  // Main Milestone Headline
  ctx.fillStyle = "#111111";
  ctx.font = "bold 46px system-ui, -apple-system, sans-serif";
  const words = input.headline.split(/\s+/).filter(Boolean);
  let line1 = "";
  let line2 = "";
  let onLine2 = false;
  for (const w of words) {
    if (!onLine2 && (line1 + " " + w).trim().length <= 36) {
      line1 = (line1 + " " + w).trim();
    } else {
      onLine2 = true;
      line2 = (line2 + " " + w).trim();
    }
  }
  ctx.fillText(line1, 84, 212);
  if (line2) {
    ctx.fillText(line2.slice(0, 38), 84, 268);
  }

  // Subheadline (Student Name + Role / Cohort)
  ctx.fillStyle = "#374151";
  ctx.font = "600 25px system-ui, -apple-system, sans-serif";
  ctx.fillText(
    `${input.studentName} (@${input.username}) · ${input.subheadline}`.slice(0, 72),
    84,
    line2 ? 326 : 284
  );

  // Metric Badges Row
  let badgeX = 84;
  const badgeY = 390;
  ctx.font = "bold 20px monospace";
  for (const badge of input.statBadges.slice(0, 3)) {
    const cleanBadge = badge.slice(0, 30);
    const width = Math.min(340, ctx.measureText(cleanBadge).width + 44);
    if (badgeX + width > 1100) break;
    ctx.fillStyle = "#f4f0e6";
    ctx.fillRect(badgeX, badgeY, width, 54);
    ctx.strokeStyle = "#181816";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(badgeX, badgeY, width, 54);
    ctx.fillStyle = "#111111";
    ctx.fillText(cleanBadge, badgeX + 20, badgeY + 34);
    badgeX += width + 18;
  }

  // Bottom Portfolio Footer Strip
  ctx.fillStyle = "#181816";
  ctx.fillRect(84, 490, 1016, 2);
  ctx.fillStyle = "#3554f5";
  ctx.font = "bold 22px monospace";
  ctx.fillText(
    `Verified Code & Sprint Portfolio -> www.roleloop.in/portfolio/${input.username}`,
    84,
    534
  );

  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, "image/png");
}
