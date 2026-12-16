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

const ISO_INK = "#141628";

const ARCHETYPE_TILE_BG: Record<ProjectLogoArchetype, string> = {
  commerce: "#EEF2FF",
  fintech: "#ECFDF5",
  ai_rag: "#F3E8FF",
  health: "#FFE4E6",
  security_ml: "#FEE2E2",
  edtech: "#FEF9C3",
  talent: "#E0F2FE",
  logistics: "#FFEDD5",
  vault: "#E0E7FF",
  events: "#FCE7F3",
};

function renderArchetypeGlyph(archetype: ProjectLogoArchetype, accentHex: string) {
  switch (archetype) {
    case "commerce":
      return (
        <g>
          {/* Cel-shaded isometric shopping bag + lightning flash */}
          <path d="M10.5 14.5H29.5L27.5 31H12.5L10.5 14.5Z" fill="#818CF8" stroke={ISO_INK} strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M15.5 14.5V11.8C15.5 9.3 17.5 7.5 20 7.5C22.5 7.5 24.5 9.3 24.5 11.8V14.5" stroke={ISO_INK} strokeWidth="1.7" strokeLinecap="round" />
          <path d="M21 17.2L17.2 22.8H20.2L19 27.8L23.2 22H20.2L21 17.2Z" fill="#FDE047" stroke={ISO_INK} strokeWidth="1.3" strokeLinejoin="round" />
        </g>
      );
    case "fintech":
      return (
        <g>
          {/* Cel-shaded payment card + rupee coin */}
          <rect x="7.5" y="11" width="23" height="16.5" rx="3.5" fill="#6EE7B7" stroke={ISO_INK} strokeWidth="1.6" />
          <path d="M7.5 16H30.5" stroke={ISO_INK} strokeWidth="1.6" />
          <circle cx="27.5" cy="25.5" r="5.5" fill="#FDE047" stroke={ISO_INK} strokeWidth="1.5" />
          <path d="M25.5 23.6H29.5M25.5 25.3H29.5M26.6 23.6C27.9 23.6 28.6 24.3 28.6 25.3C28.6 26.4 27.8 27 26.3 27L29 29" stroke={ISO_INK} strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );
    case "ai_rag":
      return (
        <g>
          {/* Cel-shaded AI robot head + 4-point sparkle */}
          <rect x="9" y="13" width="22" height="17" rx="5" fill="#C4B5FD" stroke={ISO_INK} strokeWidth="1.6" />
          <path d="M20 8V13" stroke={ISO_INK} strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="20" cy="7.5" r="2.2" fill="#FDE047" stroke={ISO_INK} strokeWidth="1.4" />
          <circle cx="15.5" cy="20.5" r="2.2" fill="#FFFFFF" stroke={ISO_INK} strokeWidth="1.4" />
          <circle cx="24.5" cy="20.5" r="2.2" fill="#FFFFFF" stroke={ISO_INK} strokeWidth="1.4" />
          <path d="M16 25.8H24" stroke={ISO_INK} strokeWidth="1.6" strokeLinecap="round" />
          <path d="M31 8L32 10.5L34.5 11.5L32 12.5L31 15L30 12.5L27.5 11.5L30 10.5L31 8Z" fill={accentHex} stroke={ISO_INK} strokeWidth="1" strokeLinejoin="round" />
        </g>
      );
    case "health":
      return (
        <g>
          {/* Cel-shaded clinical medical kit + red cross */}
          <rect x="8" y="12.5" width="24" height="18.5" rx="4.5" fill="#FFFFFF" stroke={ISO_INK} strokeWidth="1.6" />
          <path d="M15.5 12.5V10C15.5 8.9 16.4 8 17.5 8H22.5C23.6 8 24.5 8.9 24.5 10V12.5" stroke={ISO_INK} strokeWidth="1.6" />
          <path d="M18 16.5H22V19.8H25.3V23.8H22V27.1H18V23.8H14.7V19.8H18V16.5Z" fill="#FB7185" stroke={ISO_INK} strokeWidth="1.4" strokeLinejoin="round" />
        </g>
      );
    case "security_ml":
      return (
        <g>
          {/* Cel-shaded security shield + check */}
          <path d="M20 7.5L30.5 11.5V19.8C30.5 25.8 25.8 30.2 20 32.2C14.2 30.2 9.5 25.8 9.5 19.8V11.5L20 7.5Z" fill="#FCA5A5" stroke={ISO_INK} strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M20 11L27 13.8V19.5C27 23.6 23.9 26.8 20 28.2C16.1 26.8 13 23.6 13 19.5V13.8L20 11Z" fill="#FFFFFF" stroke={ISO_INK} strokeWidth="1.3" strokeLinejoin="round" />
          <path d="M16.5 19.8L19 22.3L24 17" stroke="#059669" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );
    case "edtech":
      return (
        <g>
          {/* Cel-shaded graduation cap */}
          <path d="M20 9.5L32.5 15.8L20 22L7.5 15.8L20 9.5Z" fill="#FDE047" stroke={ISO_INK} strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M12.5 18.6V25.2C12.5 27.6 15.9 29.5 20 29.5C24.1 29.5 27.5 27.6 27.5 25.2V18.6" fill="#818CF8" stroke={ISO_INK} strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M31 16.5V24.5" stroke={ISO_INK} strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="31" cy="25.5" r="1.8" fill="#FB7185" stroke={ISO_INK} strokeWidth="1.2" />
        </g>
      );
    case "talent":
      return (
        <g>
          {/* Cel-shaded verified candidate badge */}
          <rect x="9" y="9" width="22" height="23" rx="4" fill="#93C5FD" stroke={ISO_INK} strokeWidth="1.6" />
          <circle cx="20" cy="16.5" r="3.5" fill="#FDE047" stroke={ISO_INK} strokeWidth="1.4" />
          <path d="M14 26.5C14 23.4 16.7 21.5 20 21.5C23.3 21.5 26 23.4 26 26.5H14Z" fill="#FFFFFF" stroke={ISO_INK} strokeWidth="1.4" strokeLinejoin="round" />
          <circle cx="29" cy="11" r="4" fill="#34D399" stroke={ISO_INK} strokeWidth="1.3" />
          <path d="M27.3 11L28.5 12.2L30.8 9.8" stroke={ISO_INK} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );
    case "logistics":
      return (
        <g>
          {/* Cel-shaded isometric delivery parcel cube */}
          <path d="M20 7.5L31 13.2L20 19L9 13.2L20 7.5Z" fill="#FDBA74" stroke={ISO_INK} strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M9 13.2V26.2L20 32V19L9 13.2Z" fill="#FB923C" stroke={ISO_INK} strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M31 13.2V26.2L20 32V19L31 13.2Z" fill="#FED7AA" stroke={ISO_INK} strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M14.5 10.3L25.5 16.1" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      );
    case "vault":
      return (
        <g>
          {/* Cel-shaded privacy padlock vault */}
          <path d="M14.5 16.5V12.8C14.5 9.8 17 7.5 20 7.5C23 7.5 25.5 9.8 25.5 12.8V16.5" stroke={ISO_INK} strokeWidth="2" strokeLinecap="round" />
          <rect x="9.5" y="16" width="21" height="15.5" rx="4" fill="#A5B4FC" stroke={ISO_INK} strokeWidth="1.6" />
          <circle cx="20" cy="22.8" r="2.6" fill="#FDE047" stroke={ISO_INK} strokeWidth="1.4" />
          <path d="M20 25.4V28" stroke={ISO_INK} strokeWidth="1.8" strokeLinecap="round" />
        </g>
      );
    case "events":
      return (
        <g>
          {/* Cel-shaded event pass ticket */}
          <path d="M8 13.5C8 12.1 9.1 11 10.5 11H29.5C30.9 11 32 12.1 32 13.5V17C30.3 17 29 18.3 29 20C29 21.7 30.3 23 32 23V26.5C32 27.9 30.9 29 29.5 29H10.5C9.1 29 8 27.9 8 26.5V23C9.7 23 11 21.7 11 20C11 18.3 9.7 17 8 17V13.5Z" fill="#F9A8D4" stroke={ISO_INK} strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M20 14.8L21.5 18L25 18.5L22.5 21L23.1 24.5L20 22.8L16.9 24.5L17.5 21L15 18.5L18.5 18L20 14.8Z" fill="#FDE047" stroke={ISO_INK} strokeWidth="1.3" strokeLinejoin="round" />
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
          fill={ARCHETYPE_TILE_BG[meta.archetype]}
          stroke={ISO_INK}
          strokeWidth="1.5"
        />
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
