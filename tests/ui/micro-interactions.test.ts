import { describe, expect, it } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ConnectedStepper } from "../../src/components/ui/ConnectedStepper";
import { computeRubberBand } from "../../src/components/ui/ElasticScrollArea";
import { HoldToConfirmButton } from "../../src/components/ui/HoldToConfirmButton";
import { SelectionStackPreview } from "../../src/components/ui/SelectionStackPreview";
import { SkeletonTransition } from "../../src/components/ui/SkeletonTransition";
import { AnimatedEmptyState } from "../../src/components/ui/AnimatedEmptyState";

describe("Reusable micro-interaction primitives", () => {
  it("computes progressive symmetric rubber-band damping", () => {
    const small = computeRubberBand(20, 400);
    const large = computeRubberBand(400, 400);
    expect(small).toBeGreaterThan(0);
    expect(small).toBeLessThan(20);
    expect(large).toBeGreaterThan(small);
    expect(large).toBeLessThan(400);
    expect(computeRubberBand(-120, 400)).toBeCloseTo(-computeRubberBand(120, 400));
  });

  it("renders ConnectedStepper scaleX fill and aria-current step", () => {
    const html = renderToStaticMarkup(
      React.createElement(ConnectedStepper, {
        steps: [
          { id: "a", label: "One" },
          { id: "b", label: "Two" },
          { id: "c", label: "Three" },
        ],
        activeIndex: 1,
      })
    );
    expect(html).toContain("scaleX(0.5)");
    expect(html).toContain('aria-current="step"');
  });

  it("renders HoldToConfirmButton with ARIA status live region and fill layer", () => {
    const html = renderToStaticMarkup(
      React.createElement(HoldToConfirmButton, {
        label: "Hold to Delete",
        onConfirm: () => {},
      })
    );
    expect(html).toContain('data-holding="false"');
    expect(html).toContain("rl-hold-fill");
    expect(html).toContain('role="status"');
    expect(html).toContain("Hold to Delete");
  });

  it("hides SelectionStackPreview below 2 items and fans 2+ items with count badge", () => {
    const single = renderToStaticMarkup(
      React.createElement(SelectionStackPreview, {
        items: [{ id: "1", label: "Alpha" }],
      })
    );
    expect(single).toBe("");

    const multi = renderToStaticMarkup(
      React.createElement(SelectionStackPreview, {
        items: [
          { id: "1", label: "Alpha" },
          { id: "2", label: "Beta" },
          { id: "3", label: "Gamma" },
        ],
      })
    );
    expect(multi).toContain("rotate(-4deg)");
    expect(multi).toContain("tabular-nums");
    expect(multi).toContain(">3<");
  });

  it("transitions SkeletonTransition from aria-busy skeleton to staggered content", () => {
    const loadingHtml = renderToStaticMarkup(
      React.createElement(SkeletonTransition, {
        loading: true,
        skeleton: React.createElement("div", null, "loading"),
        children: React.createElement("div", null, "ready"),
      })
    );
    expect(loadingHtml).toContain('aria-busy="true"');

    const readyHtml = renderToStaticMarkup(
      React.createElement(SkeletonTransition, {
        loading: false,
        staggerIndex: 2,
        skeleton: React.createElement("div", null, "loading"),
        children: React.createElement("div", null, "ready"),
      })
    );
    expect(readyHtml).toContain("rl-content-handoff");
    expect(readyHtml).toContain("animation-delay:65ms");
  });

  it("renders AnimatedEmptyState with staggered title, description, and action", () => {
    const html = renderToStaticMarkup(
      React.createElement(AnimatedEmptyState, {
        title: "Nothing here",
        description: "Add an item to begin.",
        action: React.createElement("button", { type: "button" }, "Add"),
      })
    );
    expect(html).toContain("rl-empty-stagger");
    expect(html).toContain("Nothing here");
    expect(html).toContain("Add an item to begin.");
  });
});
