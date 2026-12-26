"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  Code2,
  Copy,
  Eye,
  EyeOff,
  Layers,
  MessageSquare,
  Sliders,
} from "lucide-react";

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

type ArtboardId = "checkout" | "catalog" | "success";
type ZoomLevel = 50 | 75 | 80 | 100 | 125 | 150;

const LAYER_TOKENS: Record<
  "navbar" | "card" | "badge" | "toast",
  {
    name: string;
    size: string;
    paddingPx: number;
    radiusPx: number;
    bg: string;
    contrast: string;
  }
> = {
  navbar: {
    name: "Navbar / Header",
    size: "Fill × 56px",
    paddingPx: 14,
    radiusPx: 0,
    bg: "#FFFFFF",
    contrast: "16.1:1 AAA",
  },
  card: {
    name: "ProductCard / Container",
    size: "100% × Auto",
    paddingPx: 16,
    radiusPx: 10,
    bg: "#FFFFFF",
    contrast: "16.1:1 AAA",
  },
  badge: {
    name: "StatusBadge / Pill",
    size: "Hug × 22px",
    paddingPx: 6,
    radiusPx: 4,
    bg: "#FADD7C",
    contrast: "13.2:1 AAA",
  },
  toast: {
    name: "ErrorToast / Alert",
    size: "Fill × Auto",
    paddingPx: 12,
    radiusPx: 6,
    bg: "#FFF1F2",
    contrast: "7.8:1 AAA",
  },
};

const COLOR_TOKENS = [
  { name: "--border-ink", hex: "#232321" },
  { name: "--accent-gold", hex: "#FADD7C" },
  { name: "--cream-bg", hex: "#FFFDF5" },
  { name: "--surface", hex: "#FFFFFF" },
  { name: "--ink", hex: "#181816" },
];

const ACCENT_SWATCHES = [
  { label: "Sprint Gold", hex: "#FADD7C" },
  { label: "Cobalt Blue", hex: "#3B82F6" },
  { label: "Verified Mint", hex: "#10B981" },
  { label: "Alert Rose", hex: "#F43F5E" },
];

export interface SavedScreenVersion {
  id: string;
  version: string;
  title: string;
  artboard: ArtboardId;
  viewport: "mobile" | "tablet" | "desktop";
  componentState: "default" | "loading" | "error" | "empty";
  author: string;
  updatedAt: string;
  summary: string;
  tokens: {
    paddingPx: number;
    radiusPx: number;
    gapPx: number;
    accentHex: string;
    contrast: string;
  };
  pins: Array<{ id: number; target: string; note: string; author: string }>;
}

export const SAVED_SCREEN_VERSIONS: SavedScreenVersion[] = [
  {
    id: "scr-v1-1",
    version: "v1.1",
    title: "v1.1 · Auth & OTP Sign-In",
    artboard: "checkout",
    viewport: "mobile",
    componentState: "default",
    author: "UI/UX Lead",
    updatedAt: "Sprint 1 · Approved",
    summary: "6-digit OTP verification sheet with 44px input height and resend countdown.",
    tokens: { paddingPx: 14, radiusPx: 8, gapPx: 12, accentHex: "#FADD7C", contrast: "16.1:1 AAA" },
    pins: [
      { id: 1, target: "OTP Input", note: "Keep numeric keypad trigger on mobile browsers.", author: "UI/UX Lead" },
      { id: 2, target: "Resend CTA", note: "Disable for 30s after dispatch to match rate limit.", author: "Security" },
    ],
  },
  {
    id: "scr-v1-2",
    version: "v1.2",
    title: "v1.2 · Catalog Grid & Filters",
    artboard: "catalog",
    viewport: "desktop",
    componentState: "default",
    author: "Product Designer",
    updatedAt: "Sprint 2 · Approved",
    summary: "Responsive 3-column product pack grid with stock pill and price alignment.",
    tokens: { paddingPx: 16, radiusPx: 10, gapPx: 12, accentHex: "#3B82F6", contrast: "14.4:1 AAA" },
    pins: [
      { id: 1, target: "Price Tag", note: "Use tabular monospace numerals for paise alignment.", author: "Frontend" },
      { id: 2, target: "Empty State", note: "Render reset-filters action when category count is 0.", author: "BA / PO" },
    ],
  },
  {
    id: "scr-v1-3",
    version: "v1.3",
    title: "v1.3 · Cart Drawer & Qty Guard",
    artboard: "checkout",
    viewport: "tablet",
    componentState: "error",
    author: "UI/UX Lead",
    updatedAt: "Sprint 3 · Approved",
    summary: "Slide-over drawer guarding qty >= 1 with inline stepper validation feedback.",
    tokens: { paddingPx: 16, radiusPx: 10, gapPx: 10, accentHex: "#FADD7C", contrast: "13.2:1 AAA" },
    pins: [
      { id: 1, target: "Qty Stepper", note: "Prevent decrement below 1; show remove confirmation.", author: "Manual QA" },
      { id: 2, target: "ErrorToast", note: "Display 400 Bad Request guard copy above primary CTA.", author: "Design QA" },
    ],
  },
  {
    id: "scr-v1-4",
    version: "v1.4",
    title: "v1.4 · Checkout & UPI State",
    artboard: "checkout",
    viewport: "mobile",
    componentState: "loading",
    author: "Frontend Lead",
    updatedAt: "Sprint 5 · Approved",
    summary: "Locked in-flight Pay CTA state preventing duplicate UPI submissions.",
    tokens: { paddingPx: 16, radiusPx: 10, gapPx: 12, accentHex: "#10B981", contrast: "15.0:1 AAA" },
    pins: [
      { id: 1, target: "Pay & Confirm", note: "Lock CTA with spinner while X-Idempotency-Key request runs.", author: "Backend Lead" },
      { id: 2, target: "Summary Card", note: "Display server-computed totalPaise before confirmation.", author: "Security" },
    ],
  },
  {
    id: "scr-v1-5",
    version: "v1.5",
    title: "v1.5 · Order Receipt & Tracking",
    artboard: "success",
    viewport: "desktop",
    componentState: "default",
    author: "Product Designer",
    updatedAt: "Sprint 6 · Approved",
    summary: "Verified order confirmation card with 12ms receipt badge and PDF action.",
    tokens: { paddingPx: 18, radiusPx: 12, gapPx: 14, accentHex: "#10B981", contrast: "16.1:1 AAA" },
    pins: [
      { id: 1, target: "StatusBadge", note: "PAID pill must stay >= 7:1 contrast in dark & light themes.", author: "A11y Lead" },
      { id: 2, target: "Invoice Button", note: "Min 44px touch target on mobile receipt drawer.", author: "UI/UX Lead" },
    ],
  },
  {
    id: "scr-v1-6",
    version: "v1.6",
    title: "v1.6 · Mobile 360px Error Banner",
    artboard: "checkout",
    viewport: "mobile",
    componentState: "error",
    author: "Design QA",
    updatedAt: "Sprint 9 · Latest",
    summary: "Reserved error banner slot ensuring zero button shift on 360px phones.",
    tokens: { paddingPx: 12, radiusPx: 6, gapPx: 12, accentHex: "#FADD7C", contrast: "7.8:1 AAA" },
    pins: [
      { id: 1, target: "StatusBadge", note: "Ensure >= 4.5:1 text contrast on accent pills for mobile sunlight legibility.", author: "Design QA" },
      { id: 2, target: "Primary CTA", note: "Minimum 44px touch height + disabled state during in-flight request.", author: "A11y Lead" },
    ],
  },
];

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
  const [artboard, setArtboard] = useState<ArtboardId>("checkout");
  const [selectedVersionId, setSelectedVersionId] = useState<string>("scr-v1-6");
  const [componentState, setComponentState] = useState<"default" | "loading" | "error" | "empty">(
    "error"
  );
  const [inspectFormat, setInspectFormat] = useState<"tailwind" | "css" | "tokens">("tailwind");
  const [rightTab, setRightTab] = useState<"inspect" | "styles" | "pins" | "screens">("inspect");
  const [zoomPct, setZoomPct] = useState<ZoomLevel>(figmaZoom);
  const [showPins, setShowPins] = useState(true);
  const [hiddenLayers, setHiddenLayers] = useState<Record<string, boolean>>({});
  const [paddingPx, setPaddingPx] = useState<number>(LAYER_TOKENS[selectedLayer].paddingPx);
  const [radiusPx, setRadiusPx] = useState<number>(LAYER_TOKENS[selectedLayer].radiusPx);
  const [gapPx, setGapPx] = useState<number>(12);
  const [accentHex, setAccentHex] = useState<string>("#FADD7C");
  const [pins, setPins] = useState<Array<{ id: number; target: string; note: string; author: string }>>([
    {
      id: 1,
      target: "StatusBadge",
      note: "Ensure >= 4.5:1 text contrast on accent pills for mobile sunlight legibility.",
      author: "Design QA",
    },
    {
      id: 2,
      target: "Primary CTA",
      note: "Minimum 44px touch height + disabled state during in-flight request.",
      author: "A11y Lead",
    },
  ]);
  const [newPinNote, setNewPinNote] = useState("");

  function selectLayerAndSync(layer: "navbar" | "card" | "badge" | "toast") {
    setSelectedLayer(layer);
    setPaddingPx(LAYER_TOKENS[layer].paddingPx);
    setRadiusPx(LAYER_TOKENS[layer].radiusPx);
  }

  function loadSavedScreen(version: SavedScreenVersion) {
    setSelectedVersionId(version.id);
    setArtboard(version.artboard);
    setFigmaViewport(version.viewport);
    setComponentState(version.componentState);
    setPaddingPx(version.tokens.paddingPx);
    setRadiusPx(version.tokens.radiusPx);
    setGapPx(version.tokens.gapPx);
    setAccentHex(version.tokens.accentHex);
    setPins(version.pins);
  }

  const activeScreenVersion =
    SAVED_SCREEN_VERSIONS.find((v) => v.id === selectedVersionId) ?? SAVED_SCREEN_VERSIONS[5];

  function handleZoomChange(next: ZoomLevel) {
    setZoomPct(next);
    setFigmaZoom(next >= 100 ? 100 : 80);
  }

  const activeToken = LAYER_TOKENS[selectedLayer];

  const liveCssCode = useMemo(() => {
    const bg = selectedLayer === "badge" ? accentHex : activeToken.bg;
    return `padding: ${paddingPx}px;\nborder-radius: ${radiusPx}px;\ngap: ${gapPx}px;\nbackground: ${bg};\nborder: 2px solid #232321;`;
  }, [activeToken.bg, accentHex, gapPx, paddingPx, radiusPx, selectedLayer]);

  const liveTailwindCode = useMemo(() => {
    return `p-[${paddingPx}px] rounded-[${radiusPx}px] gap-[${gapPx}px] border-2 border-[#232321] bg-[${
      selectedLayer === "badge" ? accentHex : activeToken.bg
    }]`;
  }, [activeToken.bg, accentHex, gapPx, paddingPx, radiusPx, selectedLayer]);

  const designTokensJson = useMemo(
    () =>
      JSON.stringify(
        {
          system: "RoleLoop Design System v2",
          project: projectName,
          viewport: figmaViewport,
          colors: Object.fromEntries(COLOR_TOKENS.map((t) => [t.name, t.hex])),
          accentOverride: accentHex,
          activeLayer: {
            id: selectedLayer,
            padding: `${paddingPx}px`,
            borderRadius: `${radiusPx}px`,
            gap: `${gapPx}px`,
            wcagContrast: activeToken.contrast,
          },
        },
        null,
        2
      ),
    [accentHex, activeToken.contrast, figmaViewport, gapPx, paddingPx, projectName, radiusPx, selectedLayer]
  );

  const canvasWidthClass =
    figmaViewport === "mobile"
      ? "max-w-[340px]"
      : figmaViewport === "tablet"
        ? "max-w-[540px]"
        : "max-w-full";

  return (
    <div
      className="flex-1 min-h-0 flex flex-col rounded-lg overflow-hidden border border-[#2C2C2C] bg-[#1E1E1E] text-[#F5F5F5] text-xs"
      style={{ colorScheme: "dark" }}
    >
      {/* Top Studio Bar */}
      <div className="bg-[#2C2C2C] border-b border-[#3E3E3E] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 font-extrabold text-[#FFFFFF]">
            <Layers className="h-3.5 w-3.5 text-[#0D99FF]" />
            UI Spec Canvas
          </span>
          <span className="text-[#666]">|</span>
          <select
            aria-label="Load saved screen version"
            value={selectedVersionId}
            onChange={(e) => {
              const found = SAVED_SCREEN_VERSIONS.find((v) => v.id === e.target.value);
              if (found) loadSavedScreen(found);
            }}
            className="rounded border border-[#3E3E3E] bg-[#1E1E1E] px-2 py-1 text-[10px] font-bold text-[#9CDCFE]"
          >
            {SAVED_SCREEN_VERSIONS.map((ver) => (
              <option key={ver.id} value={ver.id}>
                {ver.title}
              </option>
            ))}
          </select>
          <div className="inline-flex rounded bg-[#1E1E1E] p-0.5 border border-[#3E3E3E]">
            {(
              [
                { id: "checkout", label: "Checkout Flow" },
                { id: "catalog", label: "Product List" },
                { id: "success", label: "Order Receipt" },
              ] as const
            ).map((scr) => (
              <button
                key={scr.id}
                type="button"
                onClick={() => setArtboard(scr.id)}
                className={`rounded px-2.5 py-0.5 text-[10px] font-bold ${
                  artboard === scr.id ? "bg-[#0D99FF] text-white" : "text-[#BBB] hover:text-white"
                }`}
              >
                {scr.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Viewport */}
          <div className="inline-flex rounded bg-[#1E1E1E] p-0.5 border border-[#3E3E3E]">
            {(["mobile", "tablet", "desktop"] as const).map((vp) => (
              <button
                key={vp}
                type="button"
                onClick={() => setFigmaViewport(vp)}
                className={`rounded px-2 py-0.5 text-[10px] font-bold capitalize ${
                  figmaViewport === vp ? "bg-[#3E3E3E] text-white" : "text-[#999] hover:text-white"
                }`}
              >
                {vp}
              </button>
            ))}
          </div>

          {/* Zoom */}
          <select
            aria-label="Canvas Zoom"
            value={zoomPct}
            onChange={(e) => handleZoomChange(Number(e.target.value) as ZoomLevel)}
            className="rounded border border-[#3E3E3E] bg-[#1E1E1E] px-2 py-1 text-[10px] font-mono text-white"
          >
            {([50, 75, 80, 100, 125, 150] as const).map((z) => (
              <option key={z} value={z}>
                {z}%
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowPins((p) => !p)}
            className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[10px] font-bold ${
              showPins
                ? "border-[#0D99FF] bg-[#0D99FF]/20 text-white"
                : "border-[#3E3E3E] bg-[#1E1E1E] text-[#AAA]"
            }`}
          >
            <MessageSquare className="h-3 w-3" />
            Pins ({pins.length})
          </button>

          <button
            type="button"
            onClick={() => copyWithNotice(designTokensJson, "Design Tokens JSON")}
            className="inline-flex items-center gap-1 rounded bg-[#0D99FF] hover:bg-[#007BE5] text-white px-2.5 py-1 text-[10px] font-bold"
          >
            <Copy className="h-3 w-3" />
            Export Tokens
          </button>
        </div>
      </div>

      {/* Main 3-Pane Studio */}
      <div className="flex flex-col lg:grid lg:grid-cols-12 lg:flex-1 lg:min-h-0">
        {/* Left: Layers & Colors */}
        <div className="lg:col-span-3 max-h-60 lg:max-h-none bg-[#252525] border-b lg:border-b-0 lg:border-r border-[#3E3E3E] p-3 flex flex-col justify-between gap-4 overflow-y-auto shrink-0 lg:shrink">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#999]">
                Layer Tree
              </p>
              <span className="text-[10px] text-[#0D99FF] font-mono">{figmaViewport}</span>
            </div>

            <div className="space-y-1">
              {(["navbar", "card", "badge", "toast"] as const).map((layerKey) => {
                const hidden = Boolean(hiddenLayers[layerKey]);
                const active = selectedLayer === layerKey;
                return (
                  <div
                    key={layerKey}
                    className={`flex items-center justify-between rounded px-2 py-1.5 border ${
                      active
                        ? "border-[#0D99FF] bg-[#0D99FF]/15 text-white"
                        : "border-transparent hover:bg-[#2F2F2F] text-[#CCC]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => selectLayerAndSync(layerKey)}
                      className="flex-1 text-left font-mono text-[11px] truncate"
                    >
                      {LAYER_TOKENS[layerKey].name}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setHiddenLayers((prev) => ({ ...prev, [layerKey]: !prev[layerKey] }))
                      }
                      aria-label={`Toggle ${layerKey} visibility`}
                      className="text-[#888] hover:text-white ml-1"
                    >
                      {hidden ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Component State */}
            <div className="pt-2 border-t border-[#3E3E3E] space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#999]">
                Component Variant State
              </p>
              <div className="grid grid-cols-2 gap-1">
                {(["default", "loading", "error", "empty"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setComponentState(st)}
                    className={`rounded border px-2 py-1 text-[10px] font-bold capitalize ${
                      componentState === st
                        ? "border-[#0D99FF] bg-[#0D99FF] text-white"
                        : "border-[#3E3E3E] bg-[#1E1E1E] text-[#CCC]"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Swatches */}
          <div className="pt-3 border-t border-[#3E3E3E] space-y-2">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#999]">
              Saved Screens ({SAVED_SCREEN_VERSIONS.length})
            </p>
            <div className="space-y-1">
              {SAVED_SCREEN_VERSIONS.map((ver) => {
                const isVerActive = selectedVersionId === ver.id;
                return (
                  <button
                    key={ver.id}
                    type="button"
                    onClick={() => loadSavedScreen(ver)}
                    className={`w-full text-left rounded border px-2 py-1.5 text-[10px] cursor-pointer ${
                      isVerActive
                        ? "border-[#0D99FF] bg-[#0D99FF]/15 text-white"
                        : "border-[#3E3E3E] bg-[#1E1E1E] text-[#CCC] hover:border-[#0D99FF]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 font-bold">
                      <span className="truncate">{ver.title}</span>
                      <span className="text-[9px] text-[#888] shrink-0">{ver.viewport}</span>
                    </div>
                    <span className="block text-[9px] text-[#999] truncate">{ver.updatedAt} · {ver.pins.length} pins</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-[#3E3E3E] space-y-1.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#999]">
              Brand Swatches (Click to Copy)
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {COLOR_TOKENS.map((sw) => (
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

        {/* Center: Live Scaled Artboard Canvas */}
        <div
          className="lg:col-span-5 bg-[#181818] p-4 flex items-center justify-center overflow-auto min-h-[360px]"
          style={{
            backgroundImage: "radial-gradient(#333 1px, transparent 1px)",
            backgroundSize: "16px 16px",
          }}
        >
          <div
            className={`w-full ${canvasWidthClass} origin-center transition-transform`}
            style={{ transform: `scale(${zoomPct / 100})` }}
          >
            <div className="relative rounded-xl border-2 border-[#232321] bg-[#FFFDF5] text-[#111] shadow-[4px_4px_0_#000] overflow-hidden">
              {/* Navbar Layer */}
              {!hiddenLayers.navbar && (
                <div
                  onClick={() => selectLayerAndSync("navbar")}
                  style={{
                    padding: selectedLayer === "navbar" ? `${paddingPx}px` : "12px 16px",
                    borderRadius: selectedLayer === "navbar" ? `${radiusPx}px` : "0px",
                  }}
                  className={`cursor-pointer bg-white border-b-2 border-[#232321] flex items-center justify-between ${
                    selectedLayer === "navbar" ? "ring-2 ring-[#0D99FF]" : ""
                  }`}
                >
                  <span className="font-black text-xs tracking-tight">{projectName}</span>
                  {!hiddenLayers.badge && (
                    <span
                      onClick={(e) => {
                        e.stopPropagation();
                        selectLayerAndSync("badge");
                      }}
                      style={{
                        backgroundColor: accentHex,
                        padding: selectedLayer === "badge" ? `${paddingPx}px` : "2px 8px",
                        borderRadius: selectedLayer === "badge" ? `${radiusPx}px` : "4px",
                      }}
                      className={`border border-[#232321] text-[10px] font-extrabold text-[#111] ${
                        selectedLayer === "badge" ? "ring-2 ring-[#0D99FF]" : ""
                      }`}
                    >
                      {artboard === "success" ? "PAID" : componentState.toUpperCase()}
                    </span>
                  )}
                </div>
              )}

              {/* Artboard Body */}
              <div className="p-4 flex flex-col" style={{ gap: `${gapPx}px` }}>
                {!hiddenLayers.card && (
                  <div
                    onClick={() => selectLayerAndSync("card")}
                    style={{
                      padding: selectedLayer === "card" ? `${paddingPx}px` : "16px",
                      borderRadius: selectedLayer === "card" ? `${radiusPx}px` : "10px",
                    }}
                    className={`cursor-pointer bg-white border-2 border-[#232321] shadow-[3px_3px_0_#232321] space-y-2 ${
                      selectedLayer === "card" ? "ring-2 ring-[#0D99FF]" : ""
                    }`}
                  >
                    {artboard === "checkout" && (
                      <>
                        <div className="flex items-center justify-between">
                          <span className="font-extrabold text-xs">Fast Express Checkout</span>
                          <span className="font-mono text-xs font-bold">₹499</span>
                        </div>
                        <p className="text-[11px] text-[#555]">
                          {componentState === "loading"
                            ? "Validating order stock on edge server..."
                            : componentState === "empty"
                              ? "Cart is empty. Add an item to continue."
                              : "Server validates integer qty > 0 and computes totalPaise."}
                        </p>
                      </>
                    )}

                    {artboard === "catalog" && (
                      <div className="space-y-1.5">
                        <span className="font-extrabold text-xs block">Sprint Pack Catalog</span>
                        {["Starter Kit · ₹299", "Pro Express · ₹499"].map((item) => (
                          <div
                            key={item}
                            className="flex items-center justify-between rounded border border-[#E5E5DF] bg-[#FAF9F5] px-2.5 py-1.5 text-[11px] font-semibold"
                          >
                            <span>{item}</span>
                            <span style={{ backgroundColor: accentHex }} className="px-1.5 rounded text-[10px] font-bold">
                              + Add
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {artboard === "success" && (
                      <div className="text-center space-y-1 py-1">
                        <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                          <Check className="h-4 w-4" />
                        </span>
                        <p className="font-extrabold text-xs">Order #RL-9041 Confirmed</p>
                        <p className="text-[10px] text-[#555]">Idempotent receipt generated in 12ms</p>
                      </div>
                    )}
                  </div>
                )}

                {/* Alert / Toast */}
                {!hiddenLayers.toast && componentState === "error" && (
                  <div
                    onClick={() => selectLayerAndSync("toast")}
                    style={{
                      padding: selectedLayer === "toast" ? `${paddingPx}px` : "10px 12px",
                      borderRadius: selectedLayer === "toast" ? `${radiusPx}px` : "6px",
                    }}
                    className={`cursor-pointer bg-rose-50 border border-rose-300 text-rose-900 text-[11px] font-bold ${
                      selectedLayer === "toast" ? "ring-2 ring-[#0D99FF]" : ""
                    }`}
                  >
                    400 Bad Request: qty must be an integer greater than 0
                  </div>
                )}

                <button
                  type="button"
                  style={{ backgroundColor: accentHex }}
                  className="w-full rounded-md border-2 border-[#232321] py-2 font-extrabold text-xs text-[#111]"
                >
                  {artboard === "success" ? "Download Invoice PDF" : "Pay & Confirm"}
                </button>
              </div>

              {/* Optional Pin Annotations Overlay */}
              {showPins && pins.length > 0 && (
                <div className="bg-[#232321] text-white px-3 py-1.5 flex flex-wrap gap-2 text-[10px]">
                  {pins.map((pin) => (
                    <span
                      key={pin.id}
                      className="inline-flex items-center gap-1 rounded-full bg-[#0D99FF]/25 border border-[#0D99FF] px-2 py-0.5"
                    >
                      <strong>#{pin.id}</strong> {pin.target}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Inspect / Live Styles / Pins */}
        <div className="lg:col-span-4 bg-[#252525] border-t lg:border-t-0 lg:border-l border-[#3E3E3E] flex flex-col min-h-0">
          <div className="flex border-b border-[#3E3E3E] bg-[#2C2C2C] text-[11px] font-bold">
            {(
              [
                { id: "inspect", label: "Inspect", icon: Code2 },
                { id: "screens", label: `Screens (${SAVED_SCREEN_VERSIONS.length})`, icon: Layers },
                { id: "styles", label: "Style Lab", icon: Sliders },
                { id: "pins", label: `Pins (${pins.length})`, icon: MessageSquare },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setRightTab(t.id)}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 border-b-2 ${
                    rightTab === t.id
                      ? "border-[#0D99FF] text-white bg-[#252525]"
                      : "border-transparent text-[#999] hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>

          <div className="p-3 space-y-3 overflow-y-auto flex-1">
            {rightTab === "screens" && (
              <div className="space-y-2.5">
                <div className="rounded border border-[#3E3E3E] bg-[#1E1E1E] p-2.5 space-y-1">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-bold text-[#0D99FF]">{activeScreenVersion.version} Active</span>
                    <span className="text-[#6EE7B7] font-mono">{activeScreenVersion.tokens.contrast}</span>
                  </div>
                  <p className="font-bold text-white text-[11px]">{activeScreenVersion.title}</p>
                  <p className="text-[10.5px] text-[#BBB]">{activeScreenVersion.summary}</p>
                  <p className="text-[10px] font-mono text-[#9CDCFE]">
                    padding: {activeScreenVersion.tokens.paddingPx}px · radius: {activeScreenVersion.tokens.radiusPx}px · gap: {activeScreenVersion.tokens.gapPx}px
                  </p>
                </div>

                {SAVED_SCREEN_VERSIONS.map((ver) => (
                  <button
                    key={ver.id}
                    type="button"
                    onClick={() => loadSavedScreen(ver)}
                    className={`w-full text-left rounded border p-2.5 space-y-1 cursor-pointer ${
                      selectedVersionId === ver.id
                        ? "border-[#0D99FF] bg-[#0D99FF]/15"
                        : "border-[#3E3E3E] bg-[#1E1E1E] hover:border-[#0D99FF]"
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="font-bold text-white">{ver.title}</span>
                      <span className="rounded bg-[#2C2C2C] px-1.5 py-0.5 font-mono text-[#9CDCFE]">
                        {ver.viewport}
                      </span>
                    </div>
                    <p className="text-[10.5px] text-[#BBB]">{ver.summary}</p>
                    <p className="text-[9.5px] text-[#888]">
                      {ver.author} · {ver.updatedAt} · {ver.pins.length} review pins
                    </p>
                  </button>
                ))}
              </div>
            )}

            {rightTab === "inspect" && (
              <>
                <div className="rounded border border-[#3E3E3E] bg-[#1E1E1E] p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white">{activeToken.name}</span>
                    <span className="rounded bg-[#10B981]/20 px-2 py-0.5 text-[10px] font-bold text-[#6EE7B7]">
                      {activeToken.contrast}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 text-[10px] font-mono text-[#BBB] pt-1">
                    <div>
                      <span className="block text-[#777]">Size</span>
                      {activeToken.size}
                    </div>
                    <div>
                      <span className="block text-[#777]">Padding</span>
                      {paddingPx}px
                    </div>
                    <div>
                      <span className="block text-[#777]">Radius</span>
                      {radiusPx}px
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <div className="inline-flex rounded border border-[#3E3E3E] bg-[#1E1E1E] p-0.5 text-[10px] font-bold">
                      {(["tailwind", "css", "tokens"] as const).map((fmt) => (
                        <button
                          key={fmt}
                          type="button"
                          onClick={() => setInspectFormat(fmt)}
                          className={`rounded px-2 py-0.5 uppercase ${
                            inspectFormat === fmt ? "bg-[#0D99FF] text-white" : "text-[#999]"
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
                          inspectFormat === "css"
                            ? liveCssCode
                            : inspectFormat === "tokens"
                              ? designTokensJson
                              : liveTailwindCode,
                          inspectFormat.toUpperCase()
                        )
                      }
                      className="inline-flex items-center gap-1 rounded bg-[#3E3E3E] hover:bg-[#4F4F4F] px-2 py-1 text-[10px] font-bold"
                    >
                      <Copy className="h-3 w-3" />
                      Copy
                    </button>
                  </div>
                  <pre className="rounded border border-[#3E3E3E] bg-[#141414] p-2.5 font-mono text-[10px] text-[#9CDCFE] overflow-x-auto whitespace-pre-wrap">
                    {inspectFormat === "css"
                      ? liveCssCode
                      : inspectFormat === "tokens"
                        ? designTokensJson
                        : liveTailwindCode}
                  </pre>
                </div>
              </>
            )}

            {rightTab === "styles" && (
              <div className="space-y-3">
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-[#BBB]">Padding</span>
                    <span className="font-mono text-white">{paddingPx}px</span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={28}
                    value={paddingPx}
                    onChange={(e) => setPaddingPx(Number(e.target.value))}
                    className="w-full accent-[#0D99FF]"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-[#BBB]">Corner Radius</span>
                    <span className="font-mono text-white">{radiusPx}px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={20}
                    value={radiusPx}
                    onChange={(e) => setRadiusPx(Number(e.target.value))}
                    className="w-full accent-[#0D99FF]"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-[#BBB]">Auto-Layout Gap</span>
                    <span className="font-mono text-white">{gapPx}px</span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={24}
                    value={gapPx}
                    onChange={(e) => setGapPx(Number(e.target.value))}
                    className="w-full accent-[#0D99FF]"
                  />
                </div>

                <div className="space-y-1.5 pt-2 border-t border-[#3E3E3E]">
                  <span className="text-[11px] text-[#BBB] block">Primary Accent Swatch</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {ACCENT_SWATCHES.map((sw) => (
                      <button
                        key={sw.hex}
                        type="button"
                        onClick={() => setAccentHex(sw.hex)}
                        className={`flex items-center gap-2 rounded border px-2 py-1.5 text-[10px] font-bold ${
                          accentHex === sw.hex
                            ? "border-[#0D99FF] bg-[#0D99FF]/20 text-white"
                            : "border-[#3E3E3E] bg-[#1E1E1E] text-[#CCC]"
                        }`}
                      >
                        <span
                          className="h-3 w-3 rounded-full border border-white/20"
                          style={{ backgroundColor: sw.hex }}
                        />
                        {sw.label}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setPaddingPx(activeToken.paddingPx);
                    setRadiusPx(activeToken.radiusPx);
                    setGapPx(12);
                    setAccentHex("#FADD7C");
                  }}
                  className="w-full rounded border border-[#3E3E3E] bg-[#1E1E1E] hover:bg-[#333] py-1.5 text-[10px] font-bold text-[#CCC]"
                >
                  Reset Active Layer Styles
                </button>
              </div>
            )}

            {rightTab === "pins" && (
              <div className="space-y-2.5">
                {pins.map((pin) => (
                  <div
                    key={pin.id}
                    className="rounded border border-[#3E3E3E] bg-[#1E1E1E] p-2.5 space-y-1"
                  >
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="font-bold text-[#0D99FF]">
                        #{pin.id} · {pin.target}
                      </span>
                      <span className="text-[#888]">{pin.author}</span>
                    </div>
                    <p className="text-[11px] text-[#DDD]">{pin.note}</p>
                  </div>
                ))}

                <div className="space-y-1.5 pt-2 border-t border-[#3E3E3E]">
                  <input
                    value={newPinNote}
                    onChange={(e) => setNewPinNote(e.target.value)}
                    placeholder={`Add comment on ${activeToken.name}...`}
                    className="w-full rounded border border-[#3E3E3E] bg-[#1E1E1E] px-2.5 py-1.5 text-[11px] text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newPinNote.trim()) return;
                      setPins((prev) => [
                        ...prev,
                        {
                          id: prev.length + 1,
                          target: activeToken.name.split(" / ")[0],
                          note: newPinNote.trim(),
                          author: "You",
                        },
                      ]);
                      setNewPinNote("");
                    }}
                    className="w-full rounded bg-[#0D99FF] hover:bg-[#007BE5] py-1.5 text-[10px] font-bold text-white"
                  >
                    + Drop Review Pin
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
