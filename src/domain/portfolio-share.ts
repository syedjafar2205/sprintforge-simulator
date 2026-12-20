export interface PortfolioShareContext {
  username: string;
  studentName?: string;
  projectTitle?: string;
  atsScore?: number;
  verificationHash?: string;
  resumeBullets?: string[];
  deliverables?: Array<{
    day?: number;
    roleName?: string;
    taskTitle?: string;
    notes?: string;
    score?: number;
  }>;
}

export function buildPortfolioShareUrl(
  username: string,
  baseUrl = "https://www.roleloop.in"
): string {
  const trimmedUser = username.trim();
  const cleanBase = baseUrl.replace(/\/+$/, "");
  if (!trimmedUser) {
    return `${cleanBase}/portfolio`;
  }
  return `${cleanBase}/portfolio/${encodeURIComponent(trimmedUser)}`;
}

export function buildLinkedInShareUrl(ctx: PortfolioShareContext): string {
  const url = buildPortfolioShareUrl(ctx.username);
  const projectPart = ctx.projectTitle
    ? `shipped "${ctx.projectTitle}"`
    : "shipped production engineering sprint tasks";
  const atsPart =
    typeof ctx.atsScore === "number" && ctx.atsScore > 0
      ? ` · RoleLoop Verified ATS Score: ${ctx.atsScore}/100`
      : "";
  const text = [
    `Just ${projectPart} across real engineering workflows & automated code audits on RoleLoop${atsPart}.`,
    "",
    `Verified Engineering Proof & Code Evidence: ${url}`,
    "",
    "#SoftwareEngineering #PlacementPrep #RoleLoop #FullStack #AIEngineering",
  ].join("\n");
  return `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(text)}`;
}

export function buildGitHubBundleFiles(ctx: PortfolioShareContext): Record<string, string> {
  const cleanName = ctx.studentName?.trim() || ctx.username;
  const cleanProj = ctx.projectTitle?.trim() || "RoleLoop Engineering Sprint";
  const url = buildPortfolioShareUrl(ctx.username);
  const bullets = (ctx.resumeBullets ?? []).map((b) => `- ${b}`).join("\n");
  const deliverables = (ctx.deliverables ?? [])
    .slice(0, 15)
    .map(
      (d, idx) =>
        `### Deliverable ${idx + 1}: ${d.taskTitle || "Sprint Deliverable"}\n- **Role:** ${d.roleName || "Software Engineer"}\n- **Score:** ${typeof d.score === "number" ? `${d.score}/100` : "Verified"}\n\n${d.notes || "Completed and verified against automated checks."}\n`
    )
    .join("\n");

  const escapedProj = cleanProj
    .replace(/[\r\n]+/g, " ")
    .replace(/([\\"`$])/g, "\\$1");

  const readme = [
    `# ${cleanProj} — Verified Engineering Proof`,
    "",
    `**Engineer:** ${cleanName} (\`@${ctx.username}\`)`,
    typeof ctx.atsScore === "number" ? `**RoleLoop Verified ATS Score:** ${ctx.atsScore}/100` : null,
    ctx.verificationHash ? `**Verification Hash:** \`${ctx.verificationHash}\`` : null,
    `**Public Proof URL:** ${url}`,
    "",
    "## Verified Engineering Highlights",
    bullets || "- Built and tested core feature flows with automated assertions and mobile checks.",
    "",
    "## How to Push This Bundle to Your GitHub",
    "```bash",
    "git init",
    "git add .",
    `git commit -m "feat: add verified RoleLoop engineering proof for ${escapedProj}"`,
    "git branch -M main",
    "git remote add origin <YOUR_GITHUB_REPO_URL>",
    "git push -u origin main",
    "```",
  ]
    .filter((l): l is string => l !== null)
    .join("\n");

  const proofJson = JSON.stringify(
    {
      platform: "RoleLoop",
      engineer: cleanName,
      username: ctx.username,
      projectTitle: cleanProj,
      atsScore: ctx.atsScore ?? null,
      verificationHash: ctx.verificationHash ?? null,
      publicPortfolioUrl: url,
      exportedAt: new Date().toISOString(),
    },
    null,
    2
  );

  return {
    "README.md": readme,
    "VERIFIED_PROOF.json": proofJson,
    "deliverables/SUMMARY.md":
      deliverables || "# Sprint Deliverables\n\nNo sprint deliverables recorded yet.\n",
  };
}
