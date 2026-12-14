"use client";

import React from "react";
import type { AppliedDomainKind } from "../../../domain/visual-syllabus/types";

export type IsoPrimitiveKind =
  | "person"
  | "cylinder"
  | "blocks"
  | "aicube"
  | "tower"
  | "vault"
  | "screen";

export interface IsoPalette {
  top: string;
  left: string;
  right: string;
  accent: string;
  stroke: string;
}

const STATE_PALETTES: Record<
  "idle" | "active" | "done" | "error",
  Record<IsoPrimitiveKind, IsoPalette>
> = {
  active: {
    person: { top: "#FDE68A", left: "#6366F1", right: "#4338CA", accent: "#1E1B4B", stroke: "#1E1B4B" },
    cylinder: { top: "#C7D2FE", left: "#818CF8", right: "#4F46E5", accent: "#312E81", stroke: "#1E1B4B" },
    blocks: { top: "#FDE68A", left: "#F59E0B", right: "#D97706", accent: "#78350F", stroke: "#1E293B" },
    aicube: { top: "#DDD6FE", left: "#A78BFA", right: "#7C3AED", accent: "#4C1D95", stroke: "#1E1B4B" },
    tower: { top: "#99F6E4", left: "#2DD4BF", right: "#0D9488", accent: "#134E4A", stroke: "#0F172A" },
    vault: { top: "#BFDBFE", left: "#60A5FA", right: "#2563EB", accent: "#1E3A8A", stroke: "#0F172A" },
    screen: { top: "#E0E7FF", left: "#818CF8", right: "#4F46E5", accent: "#312E81", stroke: "#1E1B4B" },
  },
  done: {
    person: { top: "#FDE68A", left: "#10B981", right: "#059669", accent: "#064E3B", stroke: "#0F172A" },
    cylinder: { top: "#A7F3D0", left: "#34D399", right: "#059669", accent: "#064E3B", stroke: "#0F172A" },
    blocks: { top: "#BAE6FD", left: "#38BDF8", right: "#0284C7", accent: "#0C4A6E", stroke: "#0F172A" },
    aicube: { top: "#C7D2FE", left: "#818CF8", right: "#4F46E5", accent: "#312E81", stroke: "#1E1B4B" },
    tower: { top: "#A7F3D0", left: "#34D399", right: "#059669", accent: "#064E3B", stroke: "#0F172A" },
    vault: { top: "#99F6E4", left: "#2DD4BF", right: "#0D9488", accent: "#134E4A", stroke: "#0F172A" },
    screen: { top: "#A7F3D0", left: "#34D399", right: "#059669", accent: "#064E3B", stroke: "#0F172A" },
  },
  error: {
    person: { top: "#FECDD3", left: "#FB7185", right: "#E11D48", accent: "#881337", stroke: "#4C0519" },
    cylinder: { top: "#FECDD3", left: "#FB7185", right: "#E11D48", accent: "#881337", stroke: "#4C0519" },
    blocks: { top: "#FECDD3", left: "#FB7185", right: "#E11D48", accent: "#881337", stroke: "#4C0519" },
    aicube: { top: "#FECDD3", left: "#FB7185", right: "#E11D48", accent: "#881337", stroke: "#4C0519" },
    tower: { top: "#FECDD3", left: "#FB7185", right: "#E11D48", accent: "#881337", stroke: "#4C0519" },
    vault: { top: "#FECDD3", left: "#FB7185", right: "#E11D48", accent: "#881337", stroke: "#4C0519" },
    screen: { top: "#FECDD3", left: "#FB7185", right: "#E11D48", accent: "#881337", stroke: "#4C0519" },
  },
  idle: {
    person: { top: "#FDE68A", left: "#818CF8", right: "#4F46E5", accent: "#1E1B4B", stroke: "#1E293B" },
    cylinder: { top: "#F1F5F9", left: "#CBD5E1", right: "#94A3B8", accent: "#475569", stroke: "#334155" },
    blocks: { top: "#FEF3C7", left: "#FCD34D", right: "#F59E0B", accent: "#92400E", stroke: "#334155" },
    aicube: { top: "#EDE9FE", left: "#C4B5FD", right: "#8B5CF6", accent: "#5B21B6", stroke: "#334155" },
    tower: { top: "#CCFBF1", left: "#5EEAD4", right: "#14B8A6", accent: "#115E59", stroke: "#334155" },
    vault: { top: "#DBEAFE", left: "#93C5FD", right: "#3B82F6", accent: "#1E40AF", stroke: "#334155" },
    screen: { top: "#E0E7FF", left: "#A5B4FC", right: "#6366F1", accent: "#3730A3", stroke: "#334155" },
  },
};

export function resolveIsoPrimitive(
  id: string,
  label: string,
  sub: string,
  domainKind: AppliedDomainKind
): IsoPrimitiveKind {
  const hay = `${id} ${label} ${sub}`.toLowerCase();
  if (/(^|\b)(you|user|student|engineer|chef|customer|shopper|employee|human|analyst|dev|developer|reviewer|actor|caller|requester)(\b|$)/.test(hay)) {
    return "person";
  }
  if (/(db|sql|lake|warehouse|store|storage|redis|cache|vector|table|index|bucket|s3|bronze|silver|gold|delta|iceberg|memory)/.test(hay)) {
    return "cylinder";
  }
  if (/(stream|kafka|queue|event|token|chunk|batch|message|click|log|packet|cdc|pipeline|ingest|shuffle|partition|spark)/.test(hay)) {
    return "blocks";
  }
  if (/(auth|jwt|guard|vault|shield|trust|policy|iam|waf|tls|pki|encrypt|secret|firewall|rbac|sso|oidc|security|soc|siem|block|red team|sandbox)/.test(hay)) {
    return "vault";
  }
  if (/(llm|vlm|ai|agent|model|lora|rlhf|gpu|brain|notebook|embed|rag|mcp|eval|judge|prompt|attention|diffusion|vqa|ml|drift|bandit)/.test(hay)) {
    return "aicube";
  }
  if (/(user|client|browser|app|screen|ui|react|html|css|mobile|dashboard|chef|customer|shopper|kitchen|frontend)/.test(hay)) {
    return "screen";
  }
  if (domainKind === "data_eng") return "cylinder";
  if (domainKind === "cybersec" || domainKind === "qa_security") return "vault";
  if (domainKind === "llm" || domainKind === "ml" || domainKind === "aiops") return "aicube";
  if (domainKind === "web" || domainKind === "js_react") return "screen";
  return "tower";
}

export function IsoVisualObject({
  kind,
  state,
  cx,
  cy,
}: {
  kind: IsoPrimitiveKind;
  state: "idle" | "active" | "done" | "error";
  cx: number;
  cy: number;
}) {
  const p = STATE_PALETTES[state][kind];

  return (
    <g transform={`translate(${cx}, ${cy})`}>
      {/* Soft Ground Contact Shadow */}
      <ellipse cx="0" cy="27" rx={kind === "person" ? 18 : 34} ry={kind === "person" ? 7 : 11} fill="#0F172A" opacity="0.1" />

      {kind === "person" && (
        <g>
          {/* Legs */}
          <rect x="-7" y="9" width="5.5" height="16" rx="2.5" fill="#1E293B" stroke={p.stroke} strokeWidth="1.2" />
          <rect x="1.5" y="9" width="5.5" height="16" rx="2.5" fill="#1E293B" stroke={p.stroke} strokeWidth="1.2" />
          {/* Torso / Jacket */}
          <rect x="-11" y="-8" width="22" height="20" rx="7" fill={p.left} stroke={p.stroke} strokeWidth="1.6" />
          <path d="M 0 -8 L 0 12" stroke={p.right} strokeWidth="1.4" opacity="0.7" />
          {/* Head */}
          <circle cx="0" cy="-18" r="9" fill={p.top} stroke={p.stroke} strokeWidth="1.6" />
          {/* Hair cap */}
          <path d="M -8.5 -20 A 8.8 8.8 0 0 1 8.5 -20 Q 0 -24 -8.5 -20 Z" fill="#1E293B" />
          {/* Eyes */}
          <circle cx="-3" cy="-17.5" r="1.1" fill="#1E293B" />
          <circle cx="3" cy="-17.5" r="1.1" fill="#1E293B" />
        </g>
      )}

      {kind === "cylinder" && (
        <g>
          {/* Cylinder body */}
          <path
            d="M -28 -10 L -28 16 A 28 11 0 0 0 28 16 L 28 -10 Z"
            fill={p.left}
            stroke={p.stroke}
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          {/* Right shaded half */}
          <path
            d="M 0 1 L 0 27 A 28 11 0 0 0 28 16 L 28 -10 A 28 11 0 0 1 0 1 Z"
            fill={p.right}
            opacity="0.72"
          />
          {/* Middle seam ring */}
          <path
            d="M -28 3 A 28 11 0 0 0 28 3"
            fill="none"
            stroke={p.stroke}
            strokeWidth="1.2"
            opacity="0.65"
          />
          {/* Top elliptical cap */}
          <ellipse
            cx="0"
            cy="-10"
            rx="28"
            ry="11"
            fill={p.top}
            stroke={p.stroke}
            strokeWidth="1.75"
          />
          {/* Stacked layer glyph on top face */}
          <polygon
            points="0,-16 11,-11 0,-6 -11,-11"
            fill="none"
            stroke={p.accent}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d="M -9 -8 L 0 -3.5 L 9 -8"
            fill="none"
            stroke={p.accent}
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </g>
      )}

      {kind === "blocks" && (
        <g transform="translate(-8, -2)">
          {[0, 1, 2, 3].map((i) => {
            const ox = -18 + i * 14;
            const oy = -10 + i * 7;
            return (
              <g key={i} transform={`translate(${ox}, ${oy})`}>
                {/* Top face */}
                <polygon
                  points="0,-10 13,-4 4,2 -9,-4"
                  fill={p.top}
                  stroke={p.stroke}
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
                {/* Left face */}
                <polygon
                  points="-9,-4 4,2 4,14 -9,8"
                  fill={p.left}
                  stroke={p.stroke}
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
                {/* Right face */}
                <polygon
                  points="4,2 13,-4 13,8 4,14"
                  fill={p.right}
                  stroke={p.stroke}
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
              </g>
            );
          })}
        </g>
      )}

      {kind === "aicube" && (
        <g>
          {/* Top isometric diamond */}
          <polygon
            points="0,-24 30,-9 0,6 -30,-9"
            fill={p.top}
            stroke={p.stroke}
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          {/* Left face */}
          <polygon
            points="-30,-9 0,6 0,26 -30,11"
            fill={p.left}
            stroke={p.stroke}
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          {/* Right face */}
          <polygon
            points="0,6 30,-9 30,11 0,26"
            fill={p.right}
            stroke={p.stroke}
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          {/* Neural / AI node glyph on top face */}
          <circle cx="0" cy="-9" r="5" fill="none" stroke={p.accent} strokeWidth="1.6" />
          <circle cx="-11" cy="-9" r="2" fill={p.accent} />
          <circle cx="11" cy="-9" r="2" fill={p.accent} />
          <circle cx="0" cy="-16" r="2" fill={p.accent} />
          <circle cx="0" cy="-2" r="2" fill={p.accent} />
          {/* Side port detail */}
          <circle cx="-15" cy="9" r="3" fill="none" stroke={p.stroke} strokeWidth="1.4" />
        </g>
      )}

      {kind === "tower" && (
        <g>
          {/* Top cap */}
          <polygon
            points="0,-28 24,-16 0,-4 -24,-16"
            fill={p.top}
            stroke={p.stroke}
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          {/* Left face */}
          <polygon
            points="-24,-16 0,-4 0,26 -24,14"
            fill={p.left}
            stroke={p.stroke}
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          {/* Right face */}
          <polygon
            points="0,-4 24,-16 24,14 0,26"
            fill={p.right}
            stroke={p.stroke}
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          {/* Rack horizontal slots */}
          <line x1="-18" y1="-5" x2="-5" y2="1" stroke={p.accent} strokeWidth="1.6" strokeLinecap="round" />
          <line x1="-18" y1="3" x2="-5" y2="9" stroke={p.accent} strokeWidth="1.6" strokeLinecap="round" />
          <line x1="-18" y1="11" x2="-5" y2="17" stroke={p.accent} strokeWidth="1.6" strokeLinecap="round" />
          {/* Live LED dots */}
          <circle cx="10" cy="0" r="2.2" fill="#FFFFFF" />
          <circle cx="17" cy="-3.5" r="2.2" fill="#A7F3D0" />
        </g>
      )}

      {kind === "vault" && (
        <g>
          {/* Hexagonal isometric vault base */}
          <polygon
            points="0,-24 27,-11 0,3 -27,-11"
            fill={p.top}
            stroke={p.stroke}
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <polygon
            points="-27,-11 0,3 0,24 -27,10"
            fill={p.left}
            stroke={p.stroke}
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <polygon
            points="0,3 27,-11 27,10 0,24"
            fill={p.right}
            stroke={p.stroke}
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          {/* Shield glyph on top */}
          <path
            d="M 0 -18 L 10 -13 L 7 -5 L 0 -2 L -7 -5 L -10 -13 Z"
            fill="none"
            stroke={p.accent}
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
        </g>
      )}

      {kind === "screen" && (
        <g>
          {/* Base stand */}
          <polygon
            points="0,12 18,20 0,26 -18,18"
            fill={p.left}
            stroke={p.stroke}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Tilted isometric screen */}
          <polygon
            points="-26,-18 18,-26 26,8 -18,16"
            fill={p.top}
            stroke={p.stroke}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Screen inner bar */}
          <polygon
            points="-21,-13 14,-20 16,-12 -19,-5"
            fill={p.right}
            opacity="0.85"
          />
          <line x1="-15" y1="0" x2="10" y2="-5" stroke={p.accent} strokeWidth="2" strokeLinecap="round" />
          <line x1="-13" y1="6" x2="4" y2="3" stroke={p.accent} strokeWidth="1.6" strokeLinecap="round" />
        </g>
      )}
    </g>
  );
}
