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
  | "screen"
  | "server"
  | "gpu";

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
    person: { top: "#FDE68A", left: "#6366F1", right: "#4F46E5", accent: "#1B1B4B", stroke: "#1B1B4B" },
    cylinder: { top: "#C7D2FE", left: "#6366F1", right: "#4F46E5", accent: "#1B1B4B", stroke: "#1B1B4B" },
    blocks: { top: "#FDE68A", left: "#F59E0B", right: "#D97706", accent: "#78350F", stroke: "#1B1B4B" },
    aicube: { top: "#E0E7FF", left: "#6366F1", right: "#4F46E5", accent: "#1B1B4B", stroke: "#1B1B4B" },
    tower: { top: "#BAE6FD", left: "#38BDF8", right: "#0284C7", accent: "#0C4A6E", stroke: "#1B1B4B" },
    vault: { top: "#C7D2FE", left: "#4F46E5", right: "#1B1B4B", accent: "#312E81", stroke: "#1B1B4B" },
    screen: { top: "#E0E7FF", left: "#6366F1", right: "#4F46E5", accent: "#1B1B4B", stroke: "#1B1B4B" },
    server: { top: "#C7D2FE", left: "#4F46E5", right: "#312E81", accent: "#1B1B4B", stroke: "#1B1B4B" },
    gpu: { top: "#E0E7FF", left: "#4F46E5", right: "#1B1B4B", accent: "#0284C7", stroke: "#1B1B4B" },
  },
  done: {
    person: { top: "#FDE68A", left: "#10B981", right: "#059669", accent: "#064E3B", stroke: "#1B1B4B" },
    cylinder: { top: "#A7F3D0", left: "#10B981", right: "#059669", accent: "#064E3B", stroke: "#1B1B4B" },
    blocks: { top: "#BAE6FD", left: "#38BDF8", right: "#0284C7", accent: "#0C4A6E", stroke: "#1B1B4B" },
    aicube: { top: "#A7F3D0", left: "#10B981", right: "#059669", accent: "#064E3B", stroke: "#1B1B4B" },
    tower: { top: "#A7F3D0", left: "#10B981", right: "#059669", accent: "#064E3B", stroke: "#1B1B4B" },
    vault: { top: "#A7F3D0", left: "#10B981", right: "#059669", accent: "#064E3B", stroke: "#1B1B4B" },
    screen: { top: "#A7F3D0", left: "#10B981", right: "#059669", accent: "#064E3B", stroke: "#1B1B4B" },
    server: { top: "#A7F3D0", left: "#10B981", right: "#059669", accent: "#064E3B", stroke: "#1B1B4B" },
    gpu: { top: "#A7F3D0", left: "#10B981", right: "#059669", accent: "#064E3B", stroke: "#1B1B4B" },
  },
  error: {
    person: { top: "#FECDD3", left: "#FB7185", right: "#E11D48", accent: "#881337", stroke: "#4C0519" },
    cylinder: { top: "#FECDD3", left: "#FB7185", right: "#E11D48", accent: "#881337", stroke: "#4C0519" },
    blocks: { top: "#FECDD3", left: "#FB7185", right: "#E11D48", accent: "#881337", stroke: "#4C0519" },
    aicube: { top: "#FECDD3", left: "#FB7185", right: "#E11D48", accent: "#881337", stroke: "#4C0519" },
    tower: { top: "#FECDD3", left: "#FB7185", right: "#E11D48", accent: "#881337", stroke: "#4C0519" },
    vault: { top: "#FECDD3", left: "#FB7185", right: "#E11D48", accent: "#881337", stroke: "#4C0519" },
    screen: { top: "#FECDD3", left: "#FB7185", right: "#E11D48", accent: "#881337", stroke: "#4C0519" },
    server: { top: "#FECDD3", left: "#FB7185", right: "#E11D48", accent: "#881337", stroke: "#4C0519" },
    gpu: { top: "#FECDD3", left: "#FB7185", right: "#E11D48", accent: "#881337", stroke: "#4C0519" },
  },
  idle: {
    person: { top: "#FDE68A", left: "#818CF8", right: "#4F46E5", accent: "#1B1B4B", stroke: "#1B1B4B" },
    cylinder: { top: "#EEF2FF", left: "#CBD5E1", right: "#94A3B8", accent: "#312E81", stroke: "#1B1B4B" },
    blocks: { top: "#FEF3C7", left: "#FCD34D", right: "#D97706", accent: "#78350F", stroke: "#1B1B4B" },
    aicube: { top: "#EEF2FF", left: "#C7D2FE", right: "#6366F1", accent: "#1B1B4B", stroke: "#1B1B4B" },
    tower: { top: "#E0F2FE", left: "#7DD3FC", right: "#0284C7", accent: "#0C4A6E", stroke: "#1B1B4B" },
    vault: { top: "#E0E7FF", left: "#A5B4FC", right: "#4F46E5", accent: "#1B1B4B", stroke: "#1B1B4B" },
    screen: { top: "#EEF2FF", left: "#A5B4FC", right: "#4F46E5", accent: "#1B1B4B", stroke: "#1B1B4B" },
    server: { top: "#E2E8F0", left: "#CBD5E1", right: "#64748B", accent: "#1B1B4B", stroke: "#1B1B4B" },
    gpu: { top: "#E0F2FE", left: "#93C5FD", right: "#0284C7", accent: "#1B1B4B", stroke: "#1B1B4B" },
  },
};

export function resolveIsoPrimitive(
  id: string,
  label: string,
  sub: string,
  domainKind: AppliedDomainKind
): IsoPrimitiveKind {
  const hay = `${id} ${label} ${sub}`.toLowerCase();
  if (
    /(^|\b)(you|user|student|engineer|chef|customer|shopper|employee|human|analyst|dev|developer|reviewer|actor|caller|requester)(\b|$)/.test(
      hay
    )
  ) {
    return "person";
  }
  if (
    /(db|sql|lake|warehouse|store|storage|redis|cache|vector|table|index|bucket|s3|bronze|silver|gold|delta|iceberg|memory|pgvector|sqlite)/.test(
      hay
    )
  ) {
    return "cylinder";
  }
  if (
    /(stream|kafka|queue|event|token|chunk|batch|message|click|log|packet|cdc|pipeline|ingest|shuffle|partition|spark)/.test(
      hay
    )
  ) {
    return "blocks";
  }
  if (
    /(auth|jwt|guard|vault|shield|trust|policy|iam|waf|tls|pki|encrypt|secret|firewall|rbac|sso|oidc|security|soc|siem|block|red team|sandbox)/.test(
      hay
    )
  ) {
    return "vault";
  }
  if (/(gpu|tpu|cuda|vram|tensor core|accelerator|compute cluster|nvlink)/.test(hay)) {
    return "gpu";
  }
  if (
    /(llm|vlm|ai|agent|model|lora|rlhf|brain|notebook|embed|rag|mcp|eval|judge|prompt|attention|diffusion|vqa|ml|drift|bandit|neural|transformer)/.test(
      hay
    )
  ) {
    return "aicube";
  }
  if (
    /(server|api|backend|endpoint|gateway|proxy|nginx|microservice|worker|balancer|router|k8s|pod|docker|container|runtime|fastapi|express|spring)/.test(
      hay
    )
  ) {
    return "server";
  }
  if (
    /(client|browser|app|screen|ui|react|html|css|mobile|dashboard|kitchen|frontend|dom|page)/.test(
      hay
    )
  ) {
    return "screen";
  }
  if (domainKind === "data_eng") return "cylinder";
  if (domainKind === "cybersec" || domainKind === "qa_security") return "vault";
  if (domainKind === "llm" || domainKind === "ml" || domainKind === "aiops") return "aicube";
  if (domainKind === "web" || domainKind === "js_react") return "screen";
  if (domainKind === "backend" || domainKind === "devops" || domainKind === "cloud") return "server";
  return "tower";
}

export interface IsoVisualObjectProps {
  kind: IsoPrimitiveKind;
  state: "idle" | "active" | "done" | "error";
  cx: number;
  cy: number;
  scale?: number;
  dimmed?: boolean;
  selected?: boolean;
  hovered?: boolean;
  paused?: boolean;
}

export function IsoVisualObject({
  kind,
  state,
  cx,
  cy,
  scale = 1,
  dimmed = false,
  selected = false,
  hovered = false,
  paused = false,
}: IsoVisualObjectProps) {
  const p = STATE_PALETTES[state][kind];
  const strokeW = selected || hovered ? 2.15 : 1.75;
  const shouldFloat = state === "active" && !paused && !dimmed;

  return (
    <g
      transform={`translate(${cx.toFixed(2)}, ${cy.toFixed(2)}) scale(${scale.toFixed(3)})`}
      opacity={dimmed ? 0.36 : 1}
    >
      {/* Soft Ground Contact Shadow */}
      <ellipse
        cx="0"
        cy="27"
        rx={kind === "person" ? 18 : 34}
        ry={kind === "person" ? 7 : 11}
        fill="#1B1B4B"
        opacity={dimmed ? 0.08 : 0.14}
      />

      <g className={shouldFloat ? "rl-iso-float" : undefined}>
        {kind === "person" && (
          <g>
            {/* Legs */}
            <rect
              x="-7"
              y="9"
              width="5.5"
              height="16"
              rx="2.5"
              fill="#1B1B4B"
              stroke={p.stroke}
              strokeWidth="1.2"
            />
            <rect
              x="1.5"
              y="9"
              width="5.5"
              height="16"
              rx="2.5"
              fill="#1B1B4B"
              stroke={p.stroke}
              strokeWidth="1.2"
            />
            {/* Torso / Jacket */}
            <rect
              x="-11"
              y="-8"
              width="22"
              height="20"
              rx="7"
              fill={p.left}
              stroke={p.stroke}
              strokeWidth={strokeW}
            />
            <path d="M 0 -8 L 0 12" stroke={p.right} strokeWidth="1.4" opacity="0.75" />
            {/* Head */}
            <circle
              cx="0"
              cy="-18"
              r="9"
              fill={p.top}
              stroke={p.stroke}
              strokeWidth={strokeW}
            />
            {/* Hair cap */}
            <path d="M -8.5 -20 A 8.8 8.8 0 0 1 8.5 -20 Q 0 -24 -8.5 -20 Z" fill="#1B1B4B" />
            {/* Eyes */}
            <circle cx="-3" cy="-17.5" r="1.15" fill="#1B1B4B" />
            <circle cx="3" cy="-17.5" r="1.15" fill="#1B1B4B" />
          </g>
        )}

        {kind === "cylinder" && (
          <g>
            {/* Cylinder body */}
            <path
              d="M -28 -10 L -28 16 A 28 11 0 0 0 28 16 L 28 -10 Z"
              fill={p.left}
              stroke={p.stroke}
              strokeWidth={strokeW}
              strokeLinejoin="round"
            />
            {/* Right shaded half */}
            <path
              d="M 0 1 L 0 27 A 28 11 0 0 0 28 16 L 28 -10 A 28 11 0 0 1 0 1 Z"
              fill={p.right}
              opacity="0.75"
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
              strokeWidth={strokeW}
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
                  <polygon
                    points="0,-10 13,-4 4,2 -9,-4"
                    fill={p.top}
                    stroke={p.stroke}
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                  />
                  <polygon
                    points="-9,-4 4,2 4,14 -9,8"
                    fill={p.left}
                    stroke={p.stroke}
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                  />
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
            <polygon
              points="0,-24 30,-9 0,6 -30,-9"
              fill={p.top}
              stroke={p.stroke}
              strokeWidth={strokeW}
              strokeLinejoin="round"
            />
            <polygon
              points="-30,-9 0,6 0,26 -30,11"
              fill={p.left}
              stroke={p.stroke}
              strokeWidth={strokeW}
              strokeLinejoin="round"
            />
            <polygon
              points="0,6 30,-9 30,11 0,26"
              fill={p.right}
              stroke={p.stroke}
              strokeWidth={strokeW}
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
            <polygon
              points="0,-28 24,-16 0,-4 -24,-16"
              fill={p.top}
              stroke={p.stroke}
              strokeWidth={strokeW}
              strokeLinejoin="round"
            />
            <polygon
              points="-24,-16 0,-4 0,26 -24,14"
              fill={p.left}
              stroke={p.stroke}
              strokeWidth={strokeW}
              strokeLinejoin="round"
            />
            <polygon
              points="0,-4 24,-16 24,14 0,26"
              fill={p.right}
              stroke={p.stroke}
              strokeWidth={strokeW}
              strokeLinejoin="round"
            />
            <line x1="-18" y1="-5" x2="-5" y2="1" stroke={p.accent} strokeWidth="1.6" strokeLinecap="round" />
            <line x1="-18" y1="3" x2="-5" y2="9" stroke={p.accent} strokeWidth="1.6" strokeLinecap="round" />
            <line x1="-18" y1="11" x2="-5" y2="17" stroke={p.accent} strokeWidth="1.6" strokeLinecap="round" />
            <circle cx="10" cy="0" r="2.2" fill="#FFFFFF" />
            <circle cx="17" cy="-3.5" r="2.2" fill={state === "error" ? "#FECDD3" : "#A7F3D0"} />
          </g>
        )}

        {kind === "server" && (
          <g>
            {/* Isometric 2U Server Chassis */}
            <polygon
              points="0,-22 30,-7 0,8 -30,-7"
              fill={p.top}
              stroke={p.stroke}
              strokeWidth={strokeW}
              strokeLinejoin="round"
            />
            <polygon
              points="-30,-7 0,8 0,24 -30,9"
              fill={p.left}
              stroke={p.stroke}
              strokeWidth={strokeW}
              strokeLinejoin="round"
            />
            <polygon
              points="0,8 30,-7 30,9 0,24"
              fill={p.right}
              stroke={p.stroke}
              strokeWidth={strokeW}
              strokeLinejoin="round"
            />
            {/* Top chassis seam + cooling vents */}
            <line x1="-12" y1="-11" x2="8" y2="-1" stroke={p.accent} strokeWidth="1.3" opacity="0.55" />
            <line x1="-6" y1="-14" x2="14" y2="-4" stroke={p.accent} strokeWidth="1.3" opacity="0.55" />
            {/* Front left blade bays */}
            <line x1="-24" y1="0" x2="-6" y2="9" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" opacity="0.85" />
            <line x1="-24" y1="5.5" x2="-6" y2="14.5" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" opacity="0.55" />
            {/* Front right status LEDs */}
            <circle cx="8" cy="12" r="2.1" fill={state === "error" ? "#FECDD3" : "#34D399"} />
            <circle cx="15" cy="8.5" r="2.1" fill="#BAE6FD" />
            <circle cx="22" cy="5" r="2.1" fill="#FDE68A" />
          </g>
        )}

        {kind === "gpu" && (
          <g>
            {/* Gold PCIe Edge Connector */}
            <polygon
              points="-18,14 -4,21 -4,25 -18,18"
              fill="#F59E0B"
              stroke={p.stroke}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            {/* Isometric Compute Card Shroud */}
            <polygon
              points="0,-20 31,-5 0,10 -31,-5"
              fill={p.top}
              stroke={p.stroke}
              strokeWidth={strokeW}
              strokeLinejoin="round"
            />
            <polygon
              points="-31,-5 0,10 0,22 -31,7"
              fill={p.left}
              stroke={p.stroke}
              strokeWidth={strokeW}
              strokeLinejoin="round"
            />
            <polygon
              points="0,10 31,-5 31,7 0,22"
              fill={p.right}
              stroke={p.stroke}
              strokeWidth={strokeW}
              strokeLinejoin="round"
            />
            {/* Dual cooling fan rings on top face */}
            <ellipse cx="-10" cy="-5" rx="7.5" ry="4.2" fill="#1B1B4B" opacity="0.88" />
            <ellipse cx="-10" cy="-5" rx="2.6" ry="1.5" fill="#38BDF8" />
            <ellipse cx="10" cy="-5" rx="7.5" ry="4.2" fill="#1B1B4B" opacity="0.88" />
            <ellipse cx="10" cy="-5" rx="2.6" ry="1.5" fill="#38BDF8" />
            {/* Accent bridge LED bar */}
            <line x1="6" y1="12" x2="25" y2="3" stroke={state === "error" ? "#FECDD3" : "#38BDF8"} strokeWidth="2" strokeLinecap="round" />
          </g>
        )}

        {kind === "vault" && (
          <g>
            <polygon
              points="0,-24 27,-11 0,3 -27,-11"
              fill={p.top}
              stroke={p.stroke}
              strokeWidth={strokeW}
              strokeLinejoin="round"
            />
            <polygon
              points="-27,-11 0,3 0,24 -27,10"
              fill={p.left}
              stroke={p.stroke}
              strokeWidth={strokeW}
              strokeLinejoin="round"
            />
            <polygon
              points="0,3 27,-11 27,10 0,24"
              fill={p.right}
              stroke={p.stroke}
              strokeWidth={strokeW}
              strokeLinejoin="round"
            />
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
            <polygon
              points="0,12 18,20 0,26 -18,18"
              fill={p.left}
              stroke={p.stroke}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <polygon
              points="-26,-18 18,-26 26,8 -18,16"
              fill={p.top}
              stroke={p.stroke}
              strokeWidth={strokeW}
              strokeLinejoin="round"
            />
            <polygon
              points="-21,-13 14,-20 16,-12 -19,-5"
              fill={p.right}
              opacity="0.88"
            />
            <line x1="-15" y1="0" x2="10" y2="-5" stroke={p.accent} strokeWidth="2" strokeLinecap="round" />
            <line x1="-13" y1="6" x2="4" y2="3" stroke={p.accent} strokeWidth="1.6" strokeLinecap="round" />
          </g>
        )}
      </g>
    </g>
  );
}
