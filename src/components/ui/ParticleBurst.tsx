export interface ParticleBurstOptions {
  count?: number;
  colors?: string[];
  durationMs?: number;
}

/**
 * Restrained ephemeral canvas particle burst (8-14 particles, ~460ms ease-out).
 * Reserved for rare/rewarding actions only. Skips automatically under
 * `prefers-reduced-motion: reduce` and cleans up its DOM node on completion.
 */
export function triggerParticleBurst(
  anchor: HTMLElement | null | undefined,
  options?: ParticleBurstOptions
): void {
  if (typeof window === "undefined" || !anchor) return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

  const rect = anchor.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return;

  const count = Math.max(8, Math.min(14, options?.count ?? 12));
  const durationMs = options?.durationMs ?? 480;
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;

  const rootStyles = getComputedStyle(document.documentElement);
  const colors = options?.colors ?? [
    rootStyles.getPropertyValue("--accent").trim() || "#4f46e5",
    rootStyles.getPropertyValue("--mint").trim() || "#8be4b6",
    rootStyles.getPropertyValue("--blue").trim() || "#8196f5",
    rootStyles.getPropertyValue("--yellow").trim() || "#fadd7c",
  ];

  const size = 140;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const canvas = document.createElement("canvas");
  canvas.width = size * dpr;
  canvas.height = size * dpr;
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.position = "fixed";
  canvas.style.left = `${cx - size / 2}px`;
  canvas.style.top = `${cy - size / 2}px`;
  canvas.style.width = `${size}px`;
  canvas.style.height = `${size}px`;
  canvas.style.pointerEvents = "none";
  canvas.style.zIndex = "2147483646";
  document.body.appendChild(canvas);

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    canvas.remove();
    return;
  }
  ctx.scale(dpr, dpr);

  const particles = Array.from({ length: count }, (_, i) => {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
    const distance = 28 + Math.random() * 34;
    const radius = 2.4 + Math.random() * 2;
    return {
      angle,
      distance,
      radius,
      color: colors[i % colors.length],
    };
  });

  const start = performance.now();
  const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

  const frame = (now: number) => {
    const raw = (now - start) / durationMs;
    if (raw >= 1) {
      canvas.remove();
      return;
    }
    const progress = easeOut(Math.max(0, raw));
    const opacity = 1 - Math.pow(raw, 1.8);
    ctx.clearRect(0, 0, size, size);

    for (const p of particles) {
      const x = size / 2 + Math.cos(p.angle) * p.distance * progress;
      const y = size / 2 + Math.sin(p.angle) * p.distance * progress + raw * raw * 8;
      ctx.globalAlpha = opacity;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(x, y, p.radius * (1 - raw * 0.45), 0, Math.PI * 2);
      ctx.fill();
    }

    requestAnimationFrame(frame);
  };

  requestAnimationFrame(frame);
}
