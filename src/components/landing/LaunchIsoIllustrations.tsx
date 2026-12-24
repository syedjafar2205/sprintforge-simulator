"use client";

import React, { useState } from "react";
import { ArrowRight, RotateCcw, Sparkles } from "lucide-react";

const INK = "#141628";

export type LaunchIsoMode = "visual" | "ide" | "agents" | "resume";

interface ModeMeta {
  id: LaunchIsoMode;
  label: string;
  shortLabel: string;
  tagline: string;
  metric: string;
  accentBg: string;
  accentHex: string;
  secondaryHex: string;
}

const LAUNCH_MODES: ModeMeta[] = [
  {
    id: "visual",
    label: "Visual Learning",
    shortLabel: "Visuals",
    tagline: "Watch SQL joins, pointers, and system architecture animate step-by-step with an Audio Teacher.",
    metric: "582 Animated 3D Lessons",
    accentBg: "bg-[#EEF2FF] dark:bg-[#312E81]/45",
    accentHex: "#818CF8",
    secondaryHex: "#6EE7B7",
  },
  {
    id: "ide",
    label: "Sprint IDE & PR",
    shortLabel: "Sprint IDE",
    tagline: "Write real Python, Java, TS & SQL in a browser IDE, pass unit tests, and ship reviewed PRs.",
    metric: "125 Real Company Projects",
    accentBg: "bg-[#ECFDF5] dark:bg-[#064E3B]/40",
    accentHex: "#34D399",
    secondaryHex: "#818CF8",
  },
  {
    id: "agents",
    label: "AI Workflows",
    shortLabel: "AI Agents",
    tagline: "Connect webhooks, LLM agents, tools, and live chat endpoints visually — publish in 1 click.",
    metric: "20+ Live Agent Templates",
    accentBg: "bg-[#F5F3FF] dark:bg-[#4C1D95]/40",
    accentHex: "#A78BFA",
    secondaryHex: "#FBBF24",
  },
  {
    id: "resume",
    label: "ATS Proof",
    shortLabel: "ATS Proof",
    tagline: "Turn every verified sprint deliverable and OA score into a 92/100 recruiter-ready resume.",
    metric: "Verified Portfolio + Cert",
    accentBg: "bg-[#FFFBEB] dark:bg-[#78350F]/35",
    accentHex: "#FBBF24",
    secondaryHex: "#34D399",
  },
];

function IsoSparkle({
  x,
  y,
  scale = 1,
  delay = "0s",
}: {
  x: number;
  y: number;
  scale?: number;
  delay?: string;
}) {
  return (
    <g
      transform={`translate(${x}, ${y}) scale(${scale})`}
      className="rl-stk-pulse"
      style={{ animationDelay: delay }}
    >
      <path
        d="M0 -12 C1.5 -3.5 3.5 -1.5 12 0 C3.5 1.5 1.5 3.5 0 12 C-1.5 3.5 -3.5 1.5 -12 0 C-3.5 -1.5 -1.5 -3.5 0 -12 Z"
        fill="#FFFFFF"
        stroke={INK}
        strokeWidth={2}
        strokeLinejoin="round"
      />
    </g>
  );
}

function renderInteractiveScene(mode: LaunchIsoMode, strokeW: number, depth: number) {
  const d = Math.round(depth * 10);

  if (mode === "visual") {
    return (
      <g>
        {/* Soft Isometric Ground Shadow */}
        <ellipse cx="140" cy="176" rx="84" ry="18" fill="#4F46E5" fillOpacity="0.14" />

        {/* 3D Isometric Folder / Stage Base */}
        <g className="rl-stk-float">
          {/* Extruded Depth Base */}
          <path
            d={`M56 ${122 + d} L196 ${102 + d} Q208 ${100 + d} 210 ${112 + d} L216 ${146 + d} Q218 ${158 + d} 206 ${160 + d} L72 ${180 + d} Q60 ${182 + d} 58 ${170 + d} L52 ${136 + d} Q50 ${124 + d} 56 ${122 + d} Z`}
            fill="#6366F1"
            stroke={INK}
            strokeWidth={strokeW}
            strokeLinejoin="round"
          />
          {/* Top Cel-Shaded Face */}
          <path
            d="M54 114 L194 94 Q206 92 208 104 L214 138 Q216 150 204 152 L70 172 Q58 174 56 162 L50 128 Q48 116 54 114 Z"
            fill="#A5B4FC"
            stroke={INK}
            strokeWidth={strokeW}
            strokeLinejoin="round"
          />

          {/* 3 Fanning Lesson Cards Emerging from Base */}
          <g transform="rotate(-11 92 92)">
            <rect x="64" y="54" width="52" height="62" rx="9" fill="#FFFFFF" stroke={INK} strokeWidth={strokeW} />
            <rect x="74" y="68" width="32" height="7" rx="3.5" fill="#C7D2FE" stroke={INK} strokeWidth={1.5} />
            <rect x="74" y="82" width="24" height="6" rx="3" fill="#E0E7FF" />
            <rect x="74" y="94" width="28" height="10" rx="4" fill="#FDE68A" stroke={INK} strokeWidth={1.5} />
          </g>

          <g transform="rotate(-2 140 84)">
            <rect x="114" y="46" width="54" height="64" rx="9" fill="#FFFFFF" stroke={INK} strokeWidth={strokeW} />
            <path d="M124 84 L136 66 L146 78 L153 70 L160 84 Z" fill="#6EE7B7" stroke={INK} strokeWidth={1.5} strokeLinejoin="round" />
            <circle cx="131" cy="61" r="4" fill="#FBBF24" stroke={INK} strokeWidth={1.4} />
            <rect x="124" y="92" width="34" height="6" rx="3" fill="#A5B4FC" />
          </g>

          <g transform="rotate(9 186 88)">
            <rect x="162" y="52" width="52" height="62" rx="9" fill="#FFFFFF" stroke={INK} strokeWidth={strokeW} />
            <rect x="172" y="65" width="32" height="10" rx="4" fill="#F9A8D4" stroke={INK} strokeWidth={1.5} />
            <rect x="172" y="81" width="26" height="6" rx="3" fill="#DDD6FE" />
            <rect x="172" y="93" width="30" height="8" rx="4" fill="#818CF8" stroke={INK} strokeWidth={1.5} />
          </g>

          {/* Front Pill Button + Animated Cursor */}
          <rect
            x="104"
            y="128"
            width="62"
            height="16"
            rx="8"
            transform="rotate(-8 135 136)"
            fill="#FFFFFF"
            stroke={INK}
            strokeWidth={strokeW}
          />
          <g className="rl-stk-slide">
            <path
              d="M150 132 L152 162 L160 155 L167 166 L173 162 L166 151 L176 149 Z"
              fill="#FFFFFF"
              stroke={INK}
              strokeWidth={strokeW}
              strokeLinejoin="round"
            />
          </g>
        </g>

        <IsoSparkle x={52} y={54} scale={0.95} delay="0s" />
        <IsoSparkle x={232} y={64} scale={1.05} delay="0.6s" />
      </g>
    );
  }

  if (mode === "ide") {
    return (
      <g>
        <ellipse cx="140" cy="176" rx="84" ry="18" fill="#10B981" fillOpacity="0.14" />
        <g className="rl-stk-float">
          {/* 3D Isometric Terminal Cube Base */}
          <rect
            x="56"
            y={54 + d}
            width="168"
            height="112"
            rx="16"
            fill="#1B1B4B"
            stroke={INK}
            strokeWidth={strokeW}
          />
          <rect
            x="52"
            y="46"
            width="168"
            height="112"
            rx="16"
            fill="#1E224A"
            stroke={INK}
            strokeWidth={strokeW}
          />
          {/* Window Bar */}
          <path
            d="M52 68 H220 V62 Q220 46 204 46 H68 Q52 46 52 62 Z"
            fill="#312E81"
            stroke={INK}
            strokeWidth={strokeW}
          />
          <circle cx="70" cy="57" r="4.2" fill="#FB7185" stroke={INK} strokeWidth={1.3} />
          <circle cx="84" cy="57" r="4.2" fill="#FBBF24" stroke={INK} strokeWidth={1.3} />
          <circle cx="98" cy="57" r="4.2" fill="#34D399" stroke={INK} strokeWidth={1.3} />

          {/* Code Lines */}
          <rect x="70" y="82" width="58" height="8" rx="4" fill="#818CF8" />
          <rect x="136" y="82" width="44" height="8" rx="4" fill="#6EE7B7" />
          <rect x="84" y="100" width="82" height="8" rx="4" fill="#FDE68A" />
          <rect x="84" y="118" width="56" height="8" rx="4" fill="#C4B5FD" />
          <rect x="148" y="118" width="10" height="10" rx="2" fill="#34D399" className="rl-stk-blink" />

          {/* Floating Passed Check Badge */}
          <g className="rl-stk-slide">
            <rect
              x="164"
              y="118"
              width="74"
              height="36"
              rx="12"
              fill="#34D399"
              stroke={INK}
              strokeWidth={strokeW}
            />
            <path
              d="M179 136 L186 143 L199 129"
              fill="none"
              stroke={INK}
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <rect x="205" y="132" width="22" height="8" rx="4" fill="#FFFFFF" />
          </g>
        </g>
        <IsoSparkle x={44} y={54} scale={0.9} delay="0.2s" />
        <IsoSparkle x={236} y={76} scale={1.0} delay="0.7s" />
      </g>
    );
  }

  if (mode === "agents") {
    return (
      <g>
        <ellipse cx="140" cy="176" rx="84" ry="18" fill="#7C3AED" fillOpacity="0.16" />
        <g className="rl-stk-float">
          {/* Glowing Connector Cables */}
          <path
            d="M84 112 C110 112 112 96 138 96"
            fill="none"
            stroke="#4F46E5"
            strokeWidth={4}
            strokeLinecap="round"
          />
          <path
            d="M162 96 C188 96 190 124 212 124"
            fill="none"
            stroke="#10B981"
            strokeWidth={4}
            strokeLinecap="round"
          />

          {/* Left Trigger Node */}
          <rect x="40" y={92 + d / 2} width="54" height="46" rx="12" fill="#6366F1" stroke={INK} strokeWidth={strokeW} />
          <rect x="38" y="86" width="54" height="46" rx="12" fill="#FFFFFF" stroke={INK} strokeWidth={strokeW} />
          <circle cx="65" cy="109" r="11" fill="#818CF8" stroke={INK} strokeWidth={1.8} />
          <path d="M62 104 L71 109 L62 114 Z" fill="#FFFFFF" />

          {/* Center AI Agent Robot Head Node */}
          <g className="rl-stk-slide">
            <line x1="142" y1="42" x2="142" y2="58" stroke={INK} strokeWidth={strokeW} strokeLinecap="round" />
            <circle cx="142" cy="39" r="6" fill="#FBBF24" stroke={INK} strokeWidth={strokeW} />
            <rect x="108" y={62 + d / 2} width="68" height="62" rx="16" fill="#6D28D9" stroke={INK} strokeWidth={strokeW} />
            <rect x="106" y="56" width="68" height="62" rx="16" fill="#C4B5FD" stroke={INK} strokeWidth={strokeW} />
            <rect x="118" y="72" width="44" height="24" rx="9" fill="#1B1B4B" stroke={INK} strokeWidth={1.8} />
            <circle cx="131" cy="84" r="4.5" fill="#67E8F9" />
            <circle cx="151" cy="84" r="4.5" fill="#67E8F9" />
            <rect x="128" y="104" width="26" height="5" rx="2.5" fill="#FFFFFF" stroke={INK} strokeWidth={1.2} />
          </g>

          {/* Right Live Reply Node */}
          <rect x="194" y={106 + d / 2} width="54" height="46" rx="12" fill="#059669" stroke={INK} strokeWidth={strokeW} />
          <rect x="192" y="100" width="54" height="46" rx="12" fill="#6EE7B7" stroke={INK} strokeWidth={strokeW} />
          <path d="M208 123 L216 131 L232 115" fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <IsoSparkle x={62} y={56} scale={0.95} delay="0.1s" />
        <IsoSparkle x={224} y={62} scale={1.05} delay="0.5s" />
      </g>
    );
  }

  // resume / ATS Proof
  return (
    <g>
      <ellipse cx="140" cy="176" rx="84" ry="18" fill="#F59E0B" fillOpacity="0.16" />
      <g className="rl-stk-float">
        {/* Back Card Depth */}
        <rect x="74" y={48 + d} width="128" height="122" rx="15" fill="#4F46E5" stroke={INK} strokeWidth={strokeW} />
        {/* Resume Sheet */}
        <rect x="68" y="40" width="128" height="122" rx="15" fill="#FFFFFF" stroke={INK} strokeWidth={strokeW} />
        <rect x="82" y="54" width="64" height="10" rx="5" fill="#1B1B4B" />
        <rect x="82" y="70" width="44" height="6" rx="3" fill="#818CF8" />
        <line x1="82" y1="86" x2="182" y2="86" stroke="#E2E8F0" strokeWidth={2} />
        <rect x="82" y="96" width="96" height="8" rx="4" fill="#E0E7FF" />
        <rect x="82" y="111" width="84" height="8" rx="4" fill="#ECFDF5" />
        <rect x="82" y="126" width="70" height="8" rx="4" fill="#FEF3C7" />

        {/* Verified 92/100 Gold Seal */}
        <g className="rl-stk-slide">
          <circle cx="196" cy="136" r="26" fill="#FBBF24" stroke={INK} strokeWidth={strokeW} />
          <circle cx="196" cy="136" r="19" fill="#FEF3C7" stroke={INK} strokeWidth={1.6} />
          <text
            x="196"
            y="141"
            textAnchor="middle"
            fill={INK}
            fontSize="14"
            fontWeight="900"
            fontFamily="ui-monospace, monospace"
          >
            92
          </text>
        </g>
      </g>
      <IsoSparkle x={52} y={56} scale={0.95} delay="0.15s" />
      <IsoSparkle x={228} y={64} scale={1.0} delay="0.55s" />
    </g>
  );
}

export function LaunchIsoInteractiveStudio({
  onStartFree,
}: {
  onStartFree: () => void;
}) {
  const [mode, setMode] = useState<LaunchIsoMode>("visual");
  const [strokeLevel, setStrokeLevel] = useState<number>(2.4);
  const [depthLevel, setDepthLevel] = useState<number>(1);

  const activeMeta = LAUNCH_MODES.find((m) => m.id === mode) ?? LAUNCH_MODES[0]!;

  return (
    <section
      aria-label="Interactive RoleLoop Live Experience Preview"
      className="border-b border-[var(--line-mid)] bg-[var(--paper)] py-10 sm:py-14"
    >
      <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8">
        <div className="rounded-[24px] border-2 border-[var(--ink)] bg-[var(--surface)] shadow-[var(--sh-lg)] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* Left: Live Cel-Shaded Isometric Canvas */}
          <div
            className={`lg:col-span-6 p-5 sm:p-8 flex flex-col justify-between gap-4 border-b lg:border-b-0 lg:border-r border-[var(--line-mid)] transition-colors duration-200 ${activeMeta.accentBg}`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--ink)] bg-[var(--surface)] px-3 py-1 font-mono text-[10.5px] font-bold uppercase tracking-wider text-[var(--ink)] shadow-[var(--sh-sm)]">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Live Preview
              </span>
              <span className="rounded-full border border-[#4F46E5]/30 bg-white/85 dark:bg-[var(--surface)] px-3 py-1 font-mono text-[10.5px] font-extrabold text-[#4F46E5] dark:text-[#A5B4FC]">
                {activeMeta.metric}
              </span>
            </div>

            <div className="flex items-center justify-center py-2">
              <svg
                viewBox="0 0 280 205"
                className="w-full max-w-[300px] sm:max-w-[330px] h-auto select-none"
                role="img"
                aria-label={`${activeMeta.label} animated isometric illustration`}
              >
                {renderInteractiveScene(mode, strokeLevel, depthLevel)}
              </svg>
            </div>

            <p className="text-xs sm:text-sm font-semibold text-[var(--ink-2)] text-center max-w-md mx-auto leading-relaxed">
              {activeMeta.tagline}
            </p>
          </div>

          {/* Right: Interactive Mode & Style Controls */}
          <div className="lg:col-span-6 p-5 sm:p-8 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-mono text-[10.5px] font-extrabold uppercase tracking-wider text-[#4F46E5] dark:text-[#A5B4FC]">
                    Interactive Experience Studio
                  </p>
                  <h2 className="headline text-xl sm:text-2xl mt-0.5">
                    Explore Every Layer of RoleLoop
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMode("visual");
                    setStrokeLevel(2.4);
                    setDepthLevel(1);
                  }}
                  className="btn press min-h-[38px] sm:!h-8 !px-3 rounded-full text-xs shrink-0"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </button>
              </div>

              {/* Mode Selector Swatches */}
              <div className="space-y-2">
                <p className="text-xs font-bold text-[var(--ink-2)]">
                  Experience · <span className="text-[var(--ink)]">{activeMeta.label}</span>
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {LAUNCH_MODES.map((m) => {
                    const active = m.id === mode;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setMode(m.id)}
                        className={`press flex flex-col items-center justify-center gap-1.5 rounded-xl border-2 p-2.5 min-h-[68px] cursor-pointer transition-[background-color,border-color,color,transform] ${
                          active
                            ? "border-[var(--ink)] bg-[#EEF2FF] dark:bg-[#312E81]/50 shadow-[var(--sh-sm)]"
                            : "border-[var(--line-mid)] bg-[var(--paper)] hover:border-[#4F46E5]/50"
                        }`}
                      >
                        <span
                          className="h-7 w-7 rounded-full border-2 border-[var(--ink)] shadow-inner"
                          style={{
                            background: `conic-gradient(${m.accentHex} 0deg 180deg, ${m.secondaryHex} 180deg 360deg)`,
                          }}
                        />
                        <span className="text-[11px] font-extrabold text-[var(--ink)] leading-none">
                          {m.shortLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Interactive Sliders (Outline & 3D Depth) */}
              <div className="space-y-3 pt-1">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-bold text-[var(--ink-2)]">
                    <span>Outline Crispness</span>
                    <span className="font-mono text-[var(--ink)]">
                      {(strokeLevel / 2.4).toFixed(2)}×
                    </span>
                  </div>
                  <input
                    type="range"
                    aria-label="Outline crispness"
                    min={1.4}
                    max={3.4}
                    step={0.2}
                    value={strokeLevel}
                    onChange={(e) => setStrokeLevel(Number(e.target.value))}
                    className="w-full accent-[#4F46E5] h-8 cursor-pointer"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-bold text-[var(--ink-2)]">
                    <span>3D Isometric Depth</span>
                    <span className="font-mono text-[var(--ink)]">{depthLevel.toFixed(1)}×</span>
                  </div>
                  <input
                    type="range"
                    aria-label="3D isometric depth"
                    min={0.4}
                    max={1.6}
                    step={0.2}
                    value={depthLevel}
                    onChange={(e) => setDepthLevel(Number(e.target.value))}
                    className="w-full accent-[#4F46E5] h-8 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line-soft)]">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--ink-2)]">
                <Sparkles className="h-3.5 w-3.5 text-[#4F46E5]" />
                Runs in browser on Mobile &amp; Desktop
              </span>
              <button
                type="button"
                onClick={onStartFree}
                className="btn press btn-primary w-full sm:w-auto min-h-[42px] sm:!h-10 px-5 text-xs sm:text-sm"
              >
                Try {activeMeta.shortLabel} Free
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function LaunchIsoStepArt({
  kind,
  size = 56,
}: {
  kind: "plan" | "code" | "audit" | "proof";
  size?: number;
}) {
  return (
    <span
      className="inline-flex items-center justify-center rounded-2xl border-2 border-[var(--ink)] bg-[var(--paper)] shadow-[2px_2px_0_var(--ink)] shrink-0"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 48 48" width={size - 10} height={size - 10}>
        {kind === "plan" && (
          <g className="rl-stk-float">
            <rect x="8" y="12" width="32" height="26" rx="6" fill="#C7D2FE" stroke={INK} strokeWidth={2.2} />
            <rect x="13" y="18" width="9" height="14" rx="2.5" fill="#FFFFFF" stroke={INK} strokeWidth={1.6} />
            <rect x="26" y="18" width="9" height="9" rx="2.5" fill="#FDE68A" stroke={INK} strokeWidth={1.6} />
            <circle cx="34" cy="31" r="3" fill="#34D399" stroke={INK} strokeWidth={1.4} />
          </g>
        )}
        {kind === "code" && (
          <g className="rl-stk-float">
            <rect x="7" y="11" width="34" height="26" rx="6" fill="#1B1B4B" stroke={INK} strokeWidth={2.2} />
            <path d="M16 21 L12 25 L16 29" fill="none" stroke="#6EE7B7" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
            <path d="M26 21 L30 25 L26 29" fill="none" stroke="#818CF8" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
            <line x1="22" y1="19" x2="20" y2="31" stroke="#FBBF24" strokeWidth={2.2} strokeLinecap="round" />
            <rect x="33" y="25" width="4" height="5" rx="1" fill="#34D399" className="rl-stk-blink" />
          </g>
        )}
        {kind === "audit" && (
          <g className="rl-stk-float">
            <path
              d="M24 7 L38 13 V24 C38 33 31 39 24 41 C17 39 10 33 10 24 V13 Z"
              fill="#DDD6FE"
              stroke={INK}
              strokeWidth={2.2}
              strokeLinejoin="round"
            />
            <path
              d="M18 24 L22 28 L31 19"
              fill="none"
              stroke="#12804A"
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        )}
        {kind === "proof" && (
          <g className="rl-stk-float">
            <rect x="9" y="9" width="26" height="30" rx="5" fill="#FFFFFF" stroke={INK} strokeWidth={2.2} />
            <rect x="14" y="15" width="16" height="4" rx="2" fill="#818CF8" />
            <rect x="14" y="22" width="12" height="3.5" rx="1.5" fill="#CBD5E1" />
            <circle cx="33" cy="31" r="8" fill="#FBBF24" stroke={INK} strokeWidth={2} />
            <path d="M30 31 L32.2 33.2 L36.5 28.8" fill="none" stroke={INK} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          </g>
        )}
      </svg>
    </span>
  );
}
