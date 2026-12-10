import { describe, expect, it } from "vitest";
import {
  clampGuideTriggerPos,
  computeGuidePopupPlacement,
  getGuideTriggerDimensions,
} from "../../src/domain/guide-positioning";

describe("RoleLoop AI Help 360-degree viewport-clamped positioning", () => {
  const VIEWPORTS = [
    { name: "360x640 mobile", width: 360, height: 640 },
    { name: "390x844 mobile", width: 390, height: 844 },
    { name: "768x1024 tablet", width: 768, height: 1024 },
    { name: "1280x800 laptop", width: 1280, height: 800 },
  ];

  it("never goes off-screen or overlaps trigger at any 360-degree drag position across mobile, tablet & desktop", () => {
    for (const vp of VIEWPORTS) {
      const dims = getGuideTriggerDimensions(vp.width);
      // Sample top-left, top-center, top-right, middle-left, dead-center, middle-right, bottom-left, bottom-center, bottom-right, plus out-of-bounds drags
      const samplePoints = [
        { right: vp.width, bottom: vp.height }, // extreme top-left drag
        { right: Math.round(vp.width / 2), bottom: vp.height }, // extreme top-center
        { right: 0, bottom: vp.height }, // extreme top-right
        { right: vp.width, bottom: Math.round(vp.height / 2) }, // extreme middle-left
        { right: Math.round(vp.width / 2), bottom: Math.round(vp.height / 2) }, // dead center
        { right: 0, bottom: Math.round(vp.height / 2) }, // extreme middle-right
        { right: vp.width, bottom: 0 }, // extreme bottom-left
        { right: Math.round(vp.width / 2), bottom: 0 }, // bottom-center
        { right: 16, bottom: 16 }, // default bottom-right
        { right: -100, bottom: -50 }, // negative out of bounds
      ];

      for (const expanded of [false, true]) {
        for (const raw of samplePoints) {
          const clamped = clampGuideTriggerPos(raw.right, raw.bottom, vp);
          const triggerRight = vp.width - clamped.right;
          const triggerLeft = triggerRight - dims.width;
          const triggerBottom = vp.height - clamped.bottom;
          const triggerTop = triggerBottom - dims.height;

          // Trigger stays cleanly inside viewport
          expect(triggerLeft).toBeGreaterThanOrEqual(dims.margin);
          expect(triggerTop).toBeGreaterThanOrEqual(dims.margin);
          expect(triggerRight).toBeLessThanOrEqual(vp.width - dims.margin);
          expect(triggerBottom).toBeLessThanOrEqual(vp.height - dims.margin);

          const p = computeGuidePopupPlacement({
            pos: clamped,
            viewport: vp,
            expanded,
          });

          // Dialog NEVER leaves viewport horizontally or vertically
          expect(p.left).toBeGreaterThanOrEqual(dims.margin);
          expect(p.top).toBeGreaterThanOrEqual(dims.margin);
          expect(p.left + p.width).toBeLessThanOrEqual(vp.width - dims.margin);
          expect(p.top + p.height).toBeLessThanOrEqual(vp.height - dims.margin);

          // If trigger remains visible while open, it MUST NEVER overlap the dialog box
          if (!p.hideTriggerWhileOpen) {
            const overlaps =
              p.left < triggerRight &&
              p.left + p.width > triggerLeft &&
              p.top < triggerBottom &&
              p.top + p.height > triggerTop;
            expect(overlaps).toBe(false);
          }
        }
      }
    }
  });

  it("strictly opens BELOW when dragged to top half and ABOVE when anchored in bottom half", () => {
    const vp = { width: 1280, height: 800 };
    const topPos = clampGuideTriggerPos(20, 720, vp);
    const topOpen = computeGuidePopupPlacement({
      pos: topPos,
      viewport: vp,
      expanded: false,
    });
    expect(topOpen.openDirection).toBe("below");
    expect(topOpen.hideTriggerWhileOpen).toBe(false);
    expect(topOpen.top).toBeGreaterThan(80); // below trigger at top

    const bottomPos = clampGuideTriggerPos(20, 20, vp);
    const bottomOpen = computeGuidePopupPlacement({
      pos: bottomPos,
      viewport: vp,
      expanded: false,
    });
    expect(bottomOpen.openDirection).toBe("above");
    expect(bottomOpen.hideTriggerWhileOpen).toBe(false);
    expect(bottomOpen.top + bottomOpen.height).toBeLessThan(740); // strictly above trigger
  });
});
