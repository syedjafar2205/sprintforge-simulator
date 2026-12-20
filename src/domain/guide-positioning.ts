export interface GuideTriggerPos {
  right: number;
  bottom: number;
}

export interface GuideViewportSize {
  width: number;
  height: number;
}

export interface GuidePopupPlacement {
  left: number;
  top: number;
  width: number;
  height: number;
  openDirection: "below" | "above";
  hideTriggerWhileOpen: boolean;
}

export function getGuideTriggerDimensions(viewportWidth: number): {
  width: number;
  height: number;
  margin: number;
} {
  const isSmall = viewportWidth < 640;
  return {
    width: isSmall ? 106 : 132,
    height: isSmall ? 36 : 44,
    margin: isSmall ? 8 : 12,
  };
}

export function clampGuideTriggerPos(
  right: number,
  bottom: number,
  viewport: GuideViewportSize
): GuideTriggerPos {
  const vw = Math.max(320, viewport.width);
  const vh = Math.max(320, viewport.height);
  const { width: triggerW, height: triggerH, margin } = getGuideTriggerDimensions(vw);
  const maxRight = Math.max(margin, vw - triggerW - margin);
  const maxBottom = Math.max(margin, vh - triggerH - margin);
  return {
    right: Math.round(Math.min(Math.max(margin, right), maxRight)),
    bottom: Math.round(Math.min(Math.max(margin, bottom), maxBottom)),
  };
}

/**
 * Computes exact non-overlapping, viewport-clamped coordinates for the AI Copilot popup
 * across all 360 degrees of trigger placement (top, bottom, left, right, corners, center).
 *
 * - Trigger in upper half -> popup strictly opens BELOW trigger.
 * - Trigger in lower half -> popup strictly opens ABOVE trigger.
 * - Never clips left, right, top, or bottom edge on 360px mobile or desktop.
 * - Hides the trigger pill automatically if remaining space on a cramped screen would
 *   otherwise overlap the dialog box.
 */
export function computeGuidePopupPlacement(params: {
  pos: GuideTriggerPos;
  viewport: GuideViewportSize;
  expanded: boolean;
}): GuidePopupPlacement {
  const vw = Math.max(320, params.viewport.width);
  const vh = Math.max(240, params.viewport.height);
  const { width: triggerW, height: triggerH, margin } = getGuideTriggerDimensions(vw);
  const gap = 10;

  const clampedPos = clampGuideTriggerPos(params.pos.right, params.pos.bottom, {
    width: vw,
    height: vh,
  });

  const triggerRight = vw - clampedPos.right;
  const triggerLeft = triggerRight - triggerW;
  const triggerBottom = vh - clampedPos.bottom;
  const triggerTop = triggerBottom - triggerH;
  const triggerCenterX = triggerLeft + triggerW / 2;
  const triggerCenterY = triggerTop + triggerH / 2;

  const isCompactViewport = vw < 640;
  const isShortViewport = vh < 380;
  const topClearance = isCompactViewport ? Math.max(margin, isShortViewport ? 44 : 60) : margin;
  const bottomClearance = isCompactViewport ? Math.max(margin, isShortViewport ? 44 : 74) : margin;
  const availableVertical = Math.max(0, vh - topClearance - bottomClearance);
  const maxUsableHeight = Math.max(140, Math.min(availableVertical, vh - margin * 2));

  const desiredWidth = isCompactViewport
    ? vw - margin * 2
    : params.expanded
      ? 540
      : 390;
  const width = Math.round(Math.min(desiredWidth, vw - margin * 2));

  const desiredHeight = isCompactViewport
    ? Math.min(520, maxUsableHeight, Math.round(vh * 0.72))
    : params.expanded
      ? Math.min(640, maxUsableHeight, Math.round(vh * 0.8))
      : Math.min(540, maxUsableHeight, Math.round(vh * 0.74));

  const spaceBelow = Math.max(0, vh - bottomClearance - (triggerBottom + gap));
  const spaceAbove = Math.max(0, triggerTop - gap - topClearance);

  // Open below whenever trigger is in top half or spaceBelow exceeds spaceAbove
  const openDirection: "below" | "above" =
    triggerCenterY < vh / 2 || spaceBelow > spaceAbove ? "below" : "above";

  const availableInChosenHalf = openDirection === "below" ? spaceBelow : spaceAbove;
  const minUsableHeight = isCompactViewport
    ? Math.min(280, maxUsableHeight)
    : Math.min(320, maxUsableHeight);
  const canFitBesideTrigger = availableInChosenHalf >= Math.min(desiredHeight, minUsableHeight);

  let height = Math.round(Math.min(desiredHeight, maxUsableHeight));
  let top = topClearance;

  if (canFitBesideTrigger) {
    height = Math.round(Math.min(desiredHeight, availableInChosenHalf));
    top =
      openDirection === "below"
        ? Math.round(triggerBottom + gap)
        : Math.round(triggerTop - gap - height);
  } else {
    // Cramped height (e.g. short phone or trigger placed near dead-center):
    // give the dialog clean height aligned toward the chosen half & hide trigger while open so zero overlap occurs.
    height = Math.round(Math.min(desiredHeight, maxUsableHeight));
    top =
      openDirection === "below"
        ? Math.round(Math.min(triggerTop, vh - bottomClearance - height))
        : Math.round(Math.max(topClearance, triggerBottom - height));
  }

  const maxTop = Math.max(topClearance, vh - bottomClearance - height);
  top = Math.round(Math.min(Math.max(topClearance, top), maxTop));

  const rawLeft = triggerCenterX < vw / 2 ? triggerLeft : triggerRight - width;
  const left = Math.round(Math.min(Math.max(margin, rawLeft), vw - margin - width));

  const overlapsTrigger =
    left < triggerRight &&
    left + width > triggerLeft &&
    top < triggerBottom &&
    top + height > triggerTop;

  return {
    left,
    top,
    width,
    height,
    openDirection,
    hideTriggerWhileOpen: overlapsTrigger || !canFitBesideTrigger,
  };
}
