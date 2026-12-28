import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import React from "react";
import {
  getRoadmapGateCopy,
  isRoadmapGatedPath,
  ROADMAP_FROM_HOME_MESSAGE,
  ROADMAP_LEARN_HUB_MESSAGE,
  RoadmapGateModal,
} from "../../src/components/roleloop/RoadmapGateModal";

describe("RoadmapGateModal & route gating", () => {
  it("gates all Learn and Practice routes without blocking Home, Pricing, or Onboarding", () => {
    for (const p of [
      "/learn",
      "/learn/java",
      "/playground",
      "/ai-academy",
      "/workspace",
      "/workspace/sprint",
      "/flow",
      "/challenges",
      "/tools",
    ]) {
      expect(isRoadmapGatedPath(p), p).toBe(true);
    }

    for (const p of ["/home", "/pricing", "/onboarding", "/profile", "/admin", "/institute"]) {
      expect(isRoadmapGatedPath(p), p).toBe(false);
    }
  });

  it("returns exact copy for Visual Learning Hub vs other Learn/Practice options", () => {
    expect(getRoadmapGateCopy("/learn").message).toBe(ROADMAP_LEARN_HUB_MESSAGE);
    expect(getRoadmapGateCopy("/playground").message).toBe(ROADMAP_FROM_HOME_MESSAGE);
    expect(getRoadmapGateCopy("/ai-academy").message).toBe(ROADMAP_FROM_HOME_MESSAGE);
    expect(getRoadmapGateCopy("/workspace?tab=roadmap").message).toBe(ROADMAP_FROM_HOME_MESSAGE);
    expect(getRoadmapGateCopy("/flow").message).toBe(ROADMAP_FROM_HOME_MESSAGE);
    expect(getRoadmapGateCopy("/challenges").message).toBe(ROADMAP_FROM_HOME_MESSAGE);
    expect(getRoadmapGateCopy("/tools").message).toBe(ROADMAP_FROM_HOME_MESSAGE);
  });

  it("renders mandatory modal WITHOUT close X button on gated screens", () => {
    const html = renderToStaticMarkup(
      React.createElement(RoadmapGateModal, {
        open: true,
        title: "Choose your roadmap",
        message: ROADMAP_LEARN_HUB_MESSAGE,
        dismissible: false,
        onChooseRoadmap: () => {},
      })
    );
    expect(html).toContain(ROADMAP_LEARN_HUB_MESSAGE);
    expect(html).toContain("Choose Roadmap");
    expect(html).toContain("Full Stack Java");
    expect(html).toContain("Python + AI / ML");
    expect(html).toContain('data-roadmap-gate-dismissible="false"');
    expect(html).not.toContain('aria-label="Close roadmap reminder"');
    expect(html).not.toContain("Not now");
  });

  it("renders dismissible modal WITH close X button on Home screen and without Not now", () => {
    const html = renderToStaticMarkup(
      React.createElement(RoadmapGateModal, {
        open: true,
        title: "Select your roadmap first",
        message: ROADMAP_FROM_HOME_MESSAGE,
        dismissible: true,
        onClose: () => {},
        onChooseRoadmap: () => {},
      })
    );
    expect(html).toContain(ROADMAP_FROM_HOME_MESSAGE);
    expect(html).toContain('data-roadmap-gate-dismissible="true"');
    expect(html).toContain('aria-label="Close roadmap reminder"');
    expect(html).not.toContain("Not now");
  });
});
