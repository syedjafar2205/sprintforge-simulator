"use client";

import React, { useState } from "react";
import { Copy, Layers } from "lucide-react";

export interface FigmaToolProps {
  projectName: string;
  figmaViewport: "mobile" | "tablet" | "desktop";
  setFigmaViewport: (v: "mobile" | "tablet" | "desktop") => void;
  figmaZoom: 100 | 80;
  setFigmaZoom: (z: 100 | 80) => void;
  selectedLayer: "navbar" | "card" | "badge" | "toast";
  setSelectedLayer: (l: "navbar" | "card" | "badge" | "toast") => void;
  copyWithNotice: (text: string, label: string) => void;
}

const LAYER_TOKENS: Record<
  "navbar" | "card" | "badge" | "toast",
  {
    name: string;
    size: string;
    padding: string;
    radius: string;
    bg: string;
    contrast: string;
    css: string;
    tailwind: string;
  }
> = {
  navbar: {
    name: "Navbar / Header",
    size: "Fill × 56px",
    padding: "12px 16px",
    radius: "0px",
    bg: "#FFFFFF",
    contrast: "16.1:1 AAA",
    css: "height: 56px; padding: 12px 16px; background: #FFFFFF; border-bottom: 2px solid #232321;",
    tailwind: "h-14 px-4 py-3 bg-white border-b-2 border-[#232321]",
  },
  card: {
    name: "ProductCard / Container",
    size: "100% × Auto",
    padding: "16px",
    radius: "10px",
    bg: "#FFFFFF",
    contrast: "16.1:1 AAA",
    css: "padding: 16px; border-radius: 10px; border: 2px solid #232321; box-shadow: 3px 3px 0 #232321;",
    tailwind: "p-4 rounded-[10px] border-2 border-[#232321] shadow-[3px_3px_0_#232321]",
  },
  badge: {
    name: "StatusBadge / Pill",
    size: "Hug × 22px",
    padding: "2px 8px",
    radius: "4px",
    bg: "#FADD7C",
    contrast: "13.2:1 AAA",
    css: "padding: 2px 8px; border-radius: 4px; background: #FADD7C; color: #111111; font-weight: 800;",
    tailwind: "px-2 py-0.5 rounded bg-[#FADD7C] text-[#111] font-extrabold text-[10px]",
  },
  toast: {
    name: "ErrorToast / Alert",
    size: "Fill × Auto",
    padding: "10px 12px",
    radius: "6px",
    bg: "#FFF1F2",
    contrast: "7.8:1 AAA",
    css: "padding: 10px 12px; border-radius: 6px; background: #FFF1F2; color: #9F1239; border: 1px solid #FECDD3;",
    tailwind: "p-3 rounded-md bg-rose-50 text-rose-800 border border-rose-200 text-xs font-bold",
  },
};

export function FigmaTool({
  projectName,
  figmaViewport,
  setFigmaViewport,
  figmaZoom,
  setFigmaZoom,
  selectedLayer,
  setSelectedLayer,
  copyWithNotice,
}: FigmaToolProps) {
  const [componentState, setComponentState] = useState<"default" | "loading" | "error" | "empty">(
    "error"
  );
  const [inspectFormat, setInspectFormat] = useState<"css" | "tailwind">("tailwind");
  const [showGridOverlay, setShowGridOverlay] = useState(false);
  const [artboardDark, setArtboardDark] = useState(false);

  const token = LAYER_TOKENS[selectedLayer];
  const frameWidthClass =
    figmaViewport === "mobile"
      ? "max-w-[330px]"
      : figmaViewport === "tablet"
        ? "max-w-[440px]"
        : "max-w-[540px]";

  return (
    <div
      className="rounded-lg overflow-hidden border border-[#2C2C2C] bg-[#1E1E1E] text-white font-sans text-xs"
      style={{ colorScheme: "dark" }}
    >
      {/* UI Spec Dev Mode Toolbar */}
      <div className="bg-[#2C2C2C] px-4 py-2 flex flex-wrap items-center justify-between gap-2 border-b border-[#3E3E3E]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold text-[#A259FF]">UI Spec</span>
          <span className="text-[#AAA]">/</span>
          <span className="font-semibold">{projectName} · Checkout Spec</span>
          <span className="rounded bg-[#0FA958]/20 text-[#0FA958] px-1.5 py-0.5 text-[10px] font-bold">
            Dev Mode
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(["mobile", "tablet", "desktop"] as const).map((vp) => (
            <button
              key={vp}
              type="button"
              onClick={() => setFigmaViewport(vp)}
              className={`rounded px-2 py-1 text-[11px] font-bold capitalize ${
                figmaViewport === vp ? "bg-[#0D99FF] text-white" : "bg-[#3C3C3C] text-[#DDD]"
              }`}
            >
              {vp === "mobile" ? "360px Mobile" : vp === "tablet" ? "768px Tablet" : "1280px Desktop"}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setFigmaZoom(figmaZoom === 100 ? 80 : 100)}
            className="rounded bg-[#3C3C3C] px-2 py-1 text-[11px]"
          >
            {figmaZoom}%
          </button>
          <button
            type="button"
            onClick={() => setShowGridOverlay((v) => !v)}
            className={`rounded px-2 py-1 text-[11px] font-bold ${
              showGridOverlay ? "bg-[#A259FF] text-white" : "bg-[#3C3C3C] text-[#DDD]"
            }`}
          >
            8px Redlines
          </button>
          <button
            type="button"
            onClick={() => setArtboardDark((v) => !v)}
            className={`rounded px-2 py-1 text-[11px] font-bold ${
              artboardDark ? "bg-[#FADD7C] text-[#111]" : "bg-[#3C3C3C] text-[#DDD]"
            }`}
          >
            {artboardDark ? "Dark Preview" : "Light Preview"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[340px]">
        {/* Left Layers + Component State Tree */}
        <div className="lg:col-span-3 bg-[#252526] border-r border-[#3E3E3E] p-3 space-y-4">
          <div className="space-y-1">
            <p className="text-[10px] font-bold uppercase text-[#9E9E9E] mb-1.5 flex items-center gap-1">
              <Layers className="h-3 w-3" /> Layers
            </p>
            {(["navbar", "card", "badge", "toast"] as const).map((layerId) => (
              <button
                key={layerId}
                type="button"
                onClick={() => setSelectedLayer(layerId)}
                className={`w-full text-left px-2.5 py-1.5 rounded text-[11px] font-semibold ${
                  selectedLayer === layerId
                    ? "bg-[#0D99FF]/30 border border-[#0D99FF] text-white"
                    : "text-[#CCCCCC] hover:bg-[#333333]"
                }`}
              >
                # {LAYER_TOKENS[layerId].name}
              </button>
            ))}
          </div>

          <div className="space-y-1.5 border-t border-[#3E3E3E] pt-3">
            <p className="text-[10px] font-bold uppercase text-[#9E9E9E]">Component Variant</p>
            <div className="grid grid-cols-2 gap-1">
              {(["default", "loading", "error", "empty"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setComponentState(st)}
                  className={`rounded px-2 py-1 text-[10px] font-bold capitalize ${
                    componentState === st
                      ? "bg-[#A259FF] text-white"
                      : "bg-[#333333] text-[#CCC]"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Center Interactive Artboard */}
        <div className="lg:col-span-5 bg-[#191919] p-5 flex items-center justify-center overflow-x-auto">
          <div
            className={`relative w-full ${frameWidthClass} rounded-md border-2 border-[#0D99FF] overflow-hidden shadow-lg transition-all ${
              artboardDark ? "bg-[#181816] text-[#F4F3EF]" : "bg-[#F8F5EE] text-[#232321]"
            }`}
            style={{
              transform: `scale(${figmaZoom / 100})`,
              transformOrigin: "center top",
            }}
          >
            {showGridOverlay && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-10 opacity-30"
                style={{
                  backgroundImage:
                    "linear-gradient(to right, rgba(220,38,38,0.28) 1px, transparent 1px), linear-gradient(to bottom, rgba(220,38,38,0.28) 1px, transparent 1px)",
                  backgroundSize: "8px 8px",
                }}
              />
            )}
            <div
              onClick={() => setSelectedLayer("navbar")}
              className={`px-3 py-2.5 bg-white border-b border-[#D9D4C8] flex items-center justify-between cursor-pointer ${
                selectedLayer === "navbar" ? "ring-2 ring-[#0D99FF]" : ""
              }`}
            >
              <span className="font-black text-xs">{projectName}</span>
              <span
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedLayer("badge");
                }}
                className={`rounded bg-[#FADD7C] text-[#111] px-2 py-0.5 text-[10px] font-bold ${
                  selectedLayer === "badge" ? "ring-2 ring-[#0D99FF]" : ""
                }`}
              >
                LIVE SPEC
              </span>
            </div>

            <div className="p-3.5 space-y-2.5">
              {componentState === "loading" ? (
                <div className="rounded bg-white border border-[#D9D4C8] p-3 space-y-2 animate-pulse">
                  <div className="h-3 bg-[#E6E1D6] rounded w-2/3" />
                  <div className="h-3 bg-[#E6E1D6] rounded w-1/2" />
                  <div className="h-7 bg-[#E6E1D6] rounded w-full" />
                </div>
              ) : componentState === "empty" ? (
                <div className="rounded bg-white border-2 border-dashed border-[#D9D4C8] p-4 text-center space-y-1">
                  <p className="text-xs font-extrabold">Your Cart is Empty</p>
                  <p className="text-[10px] text-[#6B665C]">Add a product to unlock express UPI checkout.</p>
                </div>
              ) : (
                <div
                  onClick={() => setSelectedLayer("card")}
                  className={`rounded bg-white border-2 border-[#232321] p-3 space-y-2 cursor-pointer ${
                    selectedLayer === "card" ? "ring-2 ring-[#0D99FF]" : ""
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold">Mechanical Keyboard</span>
                    <span className="text-xs font-black">₹2,499</span>
                  </div>
                  <p className="text-[10px] text-[#6B665C]">
                    Viewport: {figmaViewport} · Spacing: {token.padding}
                  </p>
                  {componentState === "error" && (
                    <div
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedLayer("toast");
                      }}
                      className={`rounded bg-rose-50 border border-rose-200 px-2 py-1.5 text-[10px] font-bold text-rose-700 cursor-pointer ${
                        selectedLayer === "toast" ? "ring-2 ring-[#0D99FF]" : ""
                      }`}
                    >
                      ErrorToast: Stock is 0 — Add to Cart disabled.
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Dev Inspect Panel */}
        <div className="lg:col-span-4 bg-[#252526] border-l border-[#3E3E3E] p-3.5 space-y-3">
          <div className="flex items-center justify-between border-b border-[#3E3E3E] pb-2">
            <span className="font-bold text-xs">{token.name}</span>
            <span className="rounded bg-[#0FA958]/20 text-[#0FA958] px-1.5 py-0.5 text-[10px] font-bold">
              {token.contrast}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
            <div className="rounded bg-[#1E1E1E] p-2">
              <span className="text-[9px] text-[#888] block">BOX SIZE</span>
              {token.size}
            </div>
            <div className="rounded bg-[#1E1E1E] p-2">
              <span className="text-[9px] text-[#888] block">PADDING / RADIUS</span>
              {token.padding} · {token.radius}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div className="flex gap-1">
              {(["tailwind", "css"] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setInspectFormat(fmt)}
                  className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                    inspectFormat === fmt ? "bg-[#0D99FF] text-white" : "bg-[#333] text-[#CCC]"
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() =>
                copyWithNotice(
                  inspectFormat === "css" ? token.css : token.tailwind,
                  `${token.name} ${inspectFormat.toUpperCase()}`
                )
              }
              className="inline-flex items-center gap-1 rounded bg-[#0D99FF] px-2.5 py-1 text-[10px] font-bold"
            >
              <Copy className="h-3 w-3" />
              Copy Code
            </button>
          </div>

          <pre className="rounded bg-[#1E1E1E] border border-[#3E3E3E] p-2.5 font-mono text-[10px] text-[#CE9178] whitespace-pre-wrap break-all">
            {inspectFormat === "css" ? token.css : token.tailwind}
          </pre>

          <div className="border-t border-[#3E3E3E] pt-2.5 space-y-1.5">
            <p className="text-[10px] font-bold uppercase text-[#9E9E9E]">RoleLoop Token Swatches</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { name: "--yellow", hex: "#FADD7C" },
                { name: "--acid", hex: "#C8F558" },
                { name: "--blue", hex: "#2645E8" },
                { name: "--ink", hex: "#181816" },
              ].map((sw) => (
                <button
                  key={sw.name}
                  type="button"
                  onClick={() => copyWithNotice(sw.hex, sw.name)}
                  className="rounded border border-[#3E3E3E] bg-[#1E1E1E] p-1.5 text-left hover:border-[#0D99FF]"
                >
                  <span
                    className="block h-3 w-full rounded-sm border border-white/15 mb-1"
                    style={{ backgroundColor: sw.hex }}
                  />
                  <span className="block font-mono text-[9px] text-[#CCC] truncate">{sw.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
