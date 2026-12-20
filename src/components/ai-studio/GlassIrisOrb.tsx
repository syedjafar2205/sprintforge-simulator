"use client";

import React from "react";
import "./glass-iris.css";

/**
 * Living Glass Iris Orb — pure GPU-composited sphere with swirling blue-violet core,
 * Fresnel rim, and radial alpha mask melting cleanly into the #0E0E0E canvas.
 * Zero square edges, zero external CDN dependency, respects prefers-reduced-motion.
 */
export function GlassIrisOrb({
  size = 136,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      style={{ width: size, height: size }}
      className={`gi-orb-wrap gi-enter-orb shrink-0 select-none ${className}`}
    >
      <div className="gi-orb-halo" />
      <div className="gi-orb-sphere">
        <div className="gi-orb-swirl" />
        <div className="gi-orb-core" />
        <div className="gi-orb-specular" />
        <div className="gi-orb-ring" />
      </div>
    </div>
  );
}
