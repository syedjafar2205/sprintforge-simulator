"use client";

import React, { useId } from "react";

export type ProjectLogoArchetype =
  | "commerce"
  | "fintech"
  | "ai_rag"
  | "health"
  | "security_ml"
  | "edtech"
  | "talent"
  | "logistics"
  | "vault"
  | "events";

export interface ProjectLogoMeta {
  archetype: ProjectLogoArchetype;
  monogram: string;
  gradientFrom: string;
  gradientTo: string;
  accentHex: string;
  isAiLive: boolean;
  motifIndex: number;
}

const PALETTES: Array<{ from: string; to: string; accent: string }> = [
  { from: "#4F46E5", to: "#7C3AED", accent: "#A5B4FC" }, // Indigo -> Violet
  { from: "#059669", to: "#0D9488", accent: "#6EE7B7" }, // Emerald -> Teal
  { from: "#2563EB", to: "#0284C7", accent: "#93C5FD" }, // Cobalt -> Sky
  { from: "#D97706", to: "#EA580C", accent: "#FCD34D" }, // Amber -> Orange
  { from: "#7C3AED", to: "#DB2777", accent: "#F0ABFC" }, // Violet -> Pink
  { from: "#0F766E", to: "#0284C7", accent: "#5EEAD4" }, // Deep Teal -> Cyan
  { from: "#DC2626", to: "#EA580C", accent: "#FCA5A5" }, // Crimson -> Coral
  { from: "#0891B2", to: "#2563EB", accent: "#67E8F9" }, // Cyan -> Blue
  { from: "#9333EA", to: "#4F46E5", accent: "#C4B5FD" }, // Purple -> Indigo
  { from: "#15803D", to: "#65A30D", accent: "#BEF264" }, // Forest -> Lime
  { from: "#BE185D", to: "#9333EA", accent: "#F9A8D4" }, // Rose -> Purple
  { from: "#1E293B", to: "#475569", accent: "#38BDF8" }, // Slate -> Sky
];

const ARCHETYPE_INDEX: Record<ProjectLogoArchetype, number> = {
  commerce: 0,
  fintech: 1,
  ai_rag: 2,
  health: 3,
  security_ml: 4,
  edtech: 5,
  talent: 6,
  logistics: 7,
  vault: 8,
  events: 9,
};

export function resolveProjectArchetype(
  projectNumber: number,
  name: string,
  domain = ""
): ProjectLogoArchetype {
  const hay = `${name} ${domain}`.toLowerCase();
  if (
    /\b(rag|prompt|copilot|ai|llm|agent|semantic|citation|eval|react|hallucination|sampling|context|ocr|embedding|voice|multimodel)\b/.test(
      hay
    ) &&
    !/\b(fraud|risk|security|firewall|jailbreak|ssrf|mcp security|patch|deepfake|bot|abuse)\b/.test(
      hay
    ) &&
    !/\b(hire|talent|fairhire|resume|ats)\b/.test(hay)
  ) {
    return "ai_rag";
  }
  if (
    /\b(upi|fintech|wallet|ledger|payment|payout|fx|rent|gst|loan|sub|billsplit|clearing|escrow|finops|budget)\b/.test(
      hay
    )
  ) {
    return "fintech";
  }
  if (
    /\b(clinic|medibook|pulsecare|hospital|icu|blood|drug|lab|teleconsult|fhir|health|pandemic|clinical)\b/.test(
      hay
    )
  ) {
    return "health";
  }
  if (
    /\b(fraud|risk|shieldml|veripay|deepfake|phish|bot|abuse|firewall|jailbreak|ssrf|breach|canary|telemetry|secretsweep|cloudwaste)\b/.test(
      hay
    )
  ) {
    return "security_ml";
  }
  if (
    /\b(hire|talent|fairhire|skillproof|shiftfair|evalharness|agenteval|auditbias|ats)\b/.test(
      hay
    )
  ) {
    return "talent";
  }
  if (
    /\b(fleet|coldchain|metro|food|evgrid|agri|flood|eta|geofence|hub|dock|crisis|logistics|delivery|dispatch)\b/.test(
      hay
    )
  ) {
    return "logistics";
  }
  if (
    /\b(vault|medisafe|consent|tenantlock|webhook|keyrotate|audittamper|zerotrust|sbom|supplychain|chunk)\b/.test(
      hay
    )
  ) {
    return "vault";
  }
  if (
    /\b(event|crowdpass|ticket|seatlock|waitroom|tokenbucket|scalp|megadrop|loadshed)\b/.test(
      hay
    )
  ) {
    return "events";
  }
  if (
    /\b(edu|learn|rurallearn|a11y|caption|signbridge|exam|netsave|bitrate|sandbox|collab|cdn)\b/.test(
      hay
    )
  ) {
    return "edtech";
  }
  if (
    /\b(shopfast|commerce|checkout|cart|coupon|return|warranty|sizefit|bundle|catalog|darkpattern|price)\b/.test(
      hay
    )
  ) {
    return "commerce";
  }
  const fallbackOrder: ProjectLogoArchetype[] = [
    "commerce",
    "fintech",
    "ai_rag",
    "health",
    "security_ml",
    "edtech",
    "talent",
    "logistics",
    "vault",
    "events",
  ];
  return fallbackOrder[(Math.max(1, projectNumber) - 1) % fallbackOrder.length];
}

export function deriveProjectMonogram(projectNumber: number, name: string): string {
  if (projectNumber > 100) {
    return `A${projectNumber - 100}`;
  }
  const prefix = name.split(":")[0]?.trim() || `P${projectNumber}`;
  const cleaned = prefix.replace(/[^a-zA-Z0-9\s]/g, " ").trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  const single = words[0] ?? `P${projectNumber}`;
  const caps = single.match(/[A-Z]/g);
  if (caps && caps.length >= 2) {
    return `${caps[0]}${caps[1]}`.toUpperCase();
  }
  return single.slice(0, 2).toUpperCase();
}

export function getProjectLogoMeta(
  projectNumber: number,
  name: string,
  domain = ""
): ProjectLogoMeta {
  const archetype = resolveProjectArchetype(projectNumber, name, domain);
  const isAiLive = projectNumber > 100;
  const palIdx =
    (Math.max(1, projectNumber) * 5 + ARCHETYPE_INDEX[archetype]) % PALETTES.length;
  const palette = isAiLive
    ? PALETTES[(projectNumber % 3 === 0 ? 4 : projectNumber % 3 === 1 ? 0 : 7)]
    : PALETTES[palIdx];
  return {
    archetype,
    monogram: deriveProjectMonogram(projectNumber, name),
    gradientFrom: palette.from,
    gradientTo: palette.to,
    accentHex: palette.accent,
    isAiLive,
    motifIndex: projectNumber % 4,
  };
}

function renderArchetypeGlyph(archetype: ProjectLogoArchetype, accentHex: string) {
  switch (archetype) {
    case "commerce":
      return (
        <g>
          {/* Commerce bag + bolt */}
          <path
            d="M12 14.5H28L26.5 29H13.5L12 14.5Z"
            fill="rgba(255,255,255,0.16)"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M16 14.5V12.5C16 10.3 17.8 8.5 20 8.5C22.2 8.5 24 10.3 24 12.5V14.5"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M21 17.5L17.8 22H20.4L19.4 26.2L22.8 21.5H20.2L21 17.5Z"
            fill={accentHex}
          />
        </g>
      );
    case "fintech":
      return (
        <g>
          {/* Rupee ledger shield */}
          <path
            d="M20 8.5L29 12V19.5C29 25 25 29.2 20 31C15 29.2 11 25 11 19.5V12L20 8.5Z"
            fill="rgba(255,255,255,0.15)"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M16.5 15.5H23.5M16.5 18.5H23.5M18.5 15.5C20.6 15.5 21.8 16.7 21.8 18.5C21.8 20.4 20.4 21.6 18 21.6L22.5 26"
            stroke={accentHex}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      );
    case "ai_rag":
      return (
        <g>
          {/* AI neural spark & nodes */}
          <path
            d="M20 9.5L22.2 16.8L29.5 19L22.2 21.2L20 28.5L17.8 21.2L10.5 19L17.8 16.8L20 9.5Z"
            fill="rgba(255,255,255,0.22)"
            stroke="#FFFFFF"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="12" r="2" fill={accentHex} />
          <circle cx="28" cy="27" r="2" fill={accentHex} />
          <circle cx="28" cy="12" r="1.5" fill="#FFFFFF" />
        </g>
      );
    case "health":
      return (
        <g>
          {/* Clinical pulse cross */}
          <rect
            x="10.5"
            y="10.5"
            width="19"
            height="19"
            rx="5"
            fill="rgba(255,255,255,0.14)"
            stroke="#FFFFFF"
            strokeWidth="1.8"
          />
          <path
            d="M20 13.5V26.5M13.5 20H26.5"
            stroke="#FFFFFF"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M12.5 20H16.2L18 16.5L21 23.5L23 19H27.5"
            stroke={accentHex}
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      );
    case "security_ml":
      return (
        <g>
          {/* Radar shield */}
          <path
            d="M20 8.5L29 12V19.5C29 25 25 29.2 20 31C15 29.2 11 25 11 19.5V12L20 8.5Z"
            fill="rgba(255,255,255,0.14)"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="20" cy="19.5" r="5" stroke={accentHex} strokeWidth="1.8" strokeDasharray="3 2" />
          <circle cx="20" cy="19.5" r="2" fill="#FFFFFF" />
          <path d="M20 19.5L24.5 15" stroke={accentHex} strokeWidth="1.8" strokeLinecap="round" />
        </g>
      );
    case "edtech":
      return (
        <g>
          {/* Play cap */}
          <path
            d="M9.5 16.5L20 11L30.5 16.5L20 22L9.5 16.5Z"
            fill="rgba(255,255,255,0.2)"
            stroke="#FFFFFF"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path
            d="M14 19.2V25C14 27 16.7 28.5 20 28.5C23.3 28.5 26 27 26 25V19.2"
            stroke="#FFFFFF"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          <path d="M18.5 15.2L22.5 17.5L18.5 19.8V15.2Z" fill={accentHex} />
        </g>
      );
    case "talent":
      return (
        <g>
          {/* Talent compass */}
          <circle
            cx="20"
            cy="20"
            r="9.5"
            fill="rgba(255,255,255,0.14)"
            stroke="#FFFFFF"
            strokeWidth="2"
          />
          <path
            d="M24 16L21.4 21.4L16 24L18.6 18.6L24 16Z"
            fill={accentHex}
            stroke="#FFFFFF"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <circle cx="20" cy="20" r="1.4" fill="#111827" />
        </g>
      );
    case "logistics":
      return (
        <g>
          {/* Route pin */}
          <path
            d="M20 9.5C15.8 9.5 12.5 12.8 12.5 17C12.5 22.5 20 30 20 30C20 30 27.5 22.5 27.5 17C27.5 12.8 24.2 9.5 20 9.5Z"
            fill="rgba(255,255,255,0.18)"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="20" cy="16.8" r="3" fill={accentHex} />
          <path d="M11 28.5H29" stroke={accentHex} strokeWidth="1.8" strokeLinecap="round" strokeDasharray="3 2.5" />
        </g>
      );
    case "vault":
      return (
        <g>
          {/* Vault seal */}
          <rect
            x="10.5"
            y="10.5"
            width="19"
            height="19"
            rx="4.5"
            fill="rgba(255,255,255,0.15)"
            stroke="#FFFFFF"
            strokeWidth="2"
          />
          <circle cx="20" cy="19.5" r="4.5" stroke={accentHex} strokeWidth="2" />
          <path d="M20 15V17M20 22V24M15.5 19.5H17.5M22.5 19.5H24.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="20" cy="19.5" r="1.6" fill="#FFFFFF" />
        </g>
      );
    case "events":
      return (
        <g>
          {/* Ticket badge */}
          <path
            d="M10.5 14C10.5 12.9 11.4 12 12.5 12H27.5C28.6 12 29.5 12.9 29.5 14V17.5C28.1 17.5 27 18.6 27 20C27 21.4 28.1 22.5 29.5 22.5V26C29.5 27.1 28.6 28 27.5 28H12.5C11.4 28 10.5 27.1 10.5 26V22.5C11.9 22.5 13 21.4 13 20C13 18.6 11.9 17.5 10.5 17.5V14Z"
            fill="rgba(255,255,255,0.16)"
            stroke="#FFFFFF"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path d="M20 15.8L21.2 18.3L24 18.7L22 20.6L22.5 23.4L20 22L17.5 23.4L18 20.6L16 18.7L18.8 18.3L20 15.8Z" fill={accentHex} />
        </g>
      );
  }
}

export interface ProjectProductLogoProps {
  projectNumber: number;
  name: string;
  domain?: string;
  size?: "xs" | "sm" | "md" | "lg";
  showMonogram?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<ProjectProductLogoProps["size"]>, string> = {
  xs: "h-6 w-6",
  sm: "h-8 w-8",
  md: "h-10 w-10",
  lg: "h-12 w-12",
};

export function ProjectProductLogo({
  projectNumber,
  name,
  domain = "",
  size = "md",
  showMonogram = true,
  className = "",
}: ProjectProductLogoProps) {
  const reactId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const gradId = `rl-proj-grad-${projectNumber}-${reactId}`;
  const meta = getProjectLogoMeta(projectNumber, name, domain);

  return (
    <span
      data-project-logo={projectNumber}
      data-archetype={meta.archetype}
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${SIZE_CLASSES[size]} ${className}`}
      role="img"
      aria-label={`${name} product emblem`}
    >
      <svg
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-full w-full drop-shadow-xs"
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={meta.gradientFrom} />
            <stop offset="100%" stopColor={meta.gradientTo} />
          </linearGradient>
        </defs>
        <rect
          x="1.5"
          y="1.5"
          width="37"
          height="37"
          rx="10"
          fill={`url(#${gradId})`}
          stroke={meta.isAiLive ? "#C4B5FD" : "rgba(15, 23, 42, 0.25)"}
          strokeWidth={meta.isAiLive ? "1.8" : "1.2"}
        />
        {meta.motifIndex === 0 && (
          <circle cx="32" cy="8" r="5" fill="rgba(255,255,255,0.12)" />
        )}
        {meta.motifIndex === 1 && (
          <path d="M5 33L13 25M27 15L35 7" stroke="rgba(255,255,255,0.14)" strokeWidth="1.5" strokeLinecap="round" />
        )}
        {meta.motifIndex === 2 && (
          <rect x="4.5" y="4.5" width="31" height="31" rx="7.5" stroke="rgba(255,255,255,0.16)" strokeDasharray="2 3" />
        )}
        {meta.motifIndex === 3 && (
          <circle cx="20" cy="20" r="14.5" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
        )}
        {renderArchetypeGlyph(meta.archetype, meta.accentHex)}
      </svg>
      {showMonogram && size !== "xs" && (
        <span
          className={`absolute -bottom-1 -right-1 rounded-[5px] border px-1 py-[0.5px] font-mono text-[8.5px] font-black leading-none tracking-tight shadow-xs ${
            meta.isAiLive
              ? "border-[#C4B5FD] bg-[#1E1B4B] text-[#E0E7FF]"
              : "border-[var(--ink)]/25 bg-[var(--surface)] text-[var(--ink)]"
          }`}
        >
          {meta.monogram}
        </span>
      )}
    </span>
  );
}
