"use client";

import React, { useState } from "react";
import {
  Activity,
  Database,
  FileText,
  Figma,
  Kanban,
  Send,
} from "lucide-react";
import { AppShell } from "../../components/jellykit/AppShell";
import { Button, Card, Input, Label, Mark } from "../../components/jellykit/ui";

type ToolTab = "jira" | "figma" | "contentful" | "postman" | "sentry";

export default function CompanyToolsPage() {
  const [activeTool, setActiveTool] = useState<ToolTab>("jira");

  // Jira state
  const [jiraCol, setJiraCol] = useState<"todo" | "in_progress" | "done">("in_progress");

  // Figma state
  const [figmaViewport, setFigmaViewport] = useState<"mobile" | "desktop">("mobile");

  // Contentful state
  const [cmsHeadline, setCmsHeadline] = useState("Diwali Flash Sale — Flat 20% Off");
  const [cmsStatus, setCmsStatus] = useState<"Draft" | "Published">("Draft");

  // Postman state
  const [apiEndpoint, setApiEndpoint] = useState("/api/products?stock=0");
  const [apiResponse, setApiResponse] = useState<string | null>(null);

  // Sentry state
  const [sentryResolved, setSentryResolved] = useState(false);

  function handleRunApi() {
    if (apiEndpoint.includes("stock=0")) {
      setApiResponse(
        JSON.stringify(
          {
            status: 200,
            items: [{ id: "prod_101", title: "Mechanical Keyboard", stock: 0, badge: "Out of Stock" }],
          },
          null,
          2
        )
      );
    } else if (apiEndpoint.includes("invalid")) {
      setApiResponse(
        JSON.stringify({ status: 400, error: "Invalid query parameter" }, null, 2)
      );
    } else {
      setApiResponse(
        JSON.stringify({ status: 200, ok: true, latencyMs: 42 }, null, 2)
      );
    }
  }

  const toolTabs: Array<{ id: ToolTab; label: string; icon: React.ElementType; color: string }> = [
    { id: "jira", label: "Jira Board", icon: Kanban, color: "blue" },
    { id: "figma", label: "Figma Inspector", icon: Figma, color: "pink" },
    { id: "contentful", label: "Contentful CMS", icon: FileText, color: "yellow" },
    { id: "postman", label: "Postman / API", icon: Database, color: "mint" },
    { id: "sentry", label: "Sentry / Prod Logs", icon: Activity, color: "coral" },
  ];

  return (
    <AppShell groupName="Company Tools Sandbox" phaseNumber={1} sprintNumber={1}>
      <div className="space-y-6">
        <Card variant="accent" accentColor="lavender" className="p-6 space-y-2">
          <div className="flex flex-wrap gap-2">
            <Mark color="surface">Real IT MNC Tooling</Mark>
            <Mark color="acid">Interactive Practice</Mark>
          </div>
          <h1 className="display text-3xl">Company Tools Suite</h1>
          <p className="text-sm font-medium text-[var(--ink-2)]">
            Practice with built-in simulators of the exact tools used in IT MNCs:
            Jira, Figma, Contentful, Postman/API Console, and Sentry Telemetry.
          </p>
        </Card>

        <div className="flex flex-wrap gap-2">
          {toolTabs.map((t) => {
            const Icon = t.icon;
            return (
              <Button
                key={t.id}
                variant={activeTool === t.id ? "primary" : "default"}
                onClick={() => setActiveTool(t.id)}
              >
                <Icon className="h-4 w-4" />
                {t.label}
              </Button>
            );
          })}
        </div>

        {/* 1. Jira Simulator */}
        {activeTool === "jira" && (
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <Label>Jira · Sprint 1 Board</Label>
                <h2 className="headline text-xl mt-0.5">SHOP-101: Product Stock Badge</h2>
              </div>
              <Mark color="blue">Status: {jiraCol.replace("_", " ")}</Mark>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {(["todo", "in_progress", "done"] as const).map((col) => (
                <Card key={col} variant="flat" className="p-3.5 space-y-3 bg-[var(--paper-2)]">
                  <Label>{col.replace("_", " ")}</Label>
                  {jiraCol === col ? (
                    <Card className="p-3 space-y-2">
                      <Mark color="yellow">SHOP-101 · 5 pts</Mark>
                      <p className="text-xs font-extrabold">
                        Show Out-of-Stock badge &amp; disable button when stock = 0
                      </p>
                      <div className="flex gap-1.5 pt-1">
                        {col !== "in_progress" && (
                          <Button size="sm" onClick={() => setJiraCol("in_progress")}>
                            Move In Progress
                          </Button>
                        )}
                        {col !== "done" && (
                          <Button size="sm" variant="primary" onClick={() => setJiraCol("done")}>
                            Mark Done
                          </Button>
                        )}
                      </div>
                    </Card>
                  ) : (
                    <p className="text-xs text-[var(--ink-3)]">No tickets here</p>
                  )}
                </Card>
              ))}
            </div>
          </Card>
        )}

        {/* 2. Figma Inspector Simulator */}
        {activeTool === "figma" && (
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <Label>Figma · Design &amp; Token Inspector</Label>
                <h2 className="headline text-xl mt-0.5">ProductCard.fig</h2>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant={figmaViewport === "mobile" ? "primary" : "default"}
                  onClick={() => setFigmaViewport("mobile")}
                >
                  Mobile (360px)
                </Button>
                <Button
                  size="sm"
                  variant={figmaViewport === "desktop" ? "primary" : "default"}
                  onClick={() => setFigmaViewport("desktop")}
                >
                  Desktop (1280px)
                </Button>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card variant="flat" className="p-4 bg-[var(--paper-2)] flex justify-center">
                <div
                  className="card p-4 space-y-2"
                  style={{ width: figmaViewport === "mobile" ? "260px" : "100%" }}
                >
                  <Mark color="coral">Out of Stock</Mark>
                  <h3 className="text-sm font-extrabold">Mechanical Keyboard</h3>
                  <p className="text-xs font-mono">₹2,499</p>
                  <Button disabled className="w-full">
                    Add to Cart (Disabled)
                  </Button>
                </div>
              </Card>
              <Card variant="flat" className="p-4 space-y-2 font-mono text-xs">
                <Label>CSS / Design Tokens</Label>
                <p>border: 2px solid #2b2a27;</p>
                <p>border-radius: 6px;</p>
                <p>box-shadow: 4px 4px 0 #3a3833;</p>
                <p>badge-bg: #fa9387 (coral)</p>
              </Card>
            </div>
          </Card>
        )}

        {/* 3. Contentful CMS Simulator */}
        {activeTool === "contentful" && (
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <Label>Contentful · Headless CMS Entry</Label>
                <h2 className="headline text-xl mt-0.5">Content Model: PromoBanner</h2>
              </div>
              <Mark color={cmsStatus === "Published" ? "acid" : "yellow"}>
                {cmsStatus}
              </Mark>
            </div>
            <div className="space-y-3 max-w-xl">
              <div className="space-y-1">
                <Label htmlFor="cms-title">Banner Headline (en-IN)</Label>
                <Input
                  id="cms-title"
                  value={cmsHeadline}
                  onChange={(e) => setCmsHeadline(e.target.value)}
                />
              </div>
              <Button
                variant="accent"
                accentColor="acid"
                onClick={() =>
                  setCmsStatus((s) => (s === "Draft" ? "Published" : "Draft"))
                }
              >
                {cmsStatus === "Draft" ? "Publish Entry" : "Unpublish to Draft"}
              </Button>
            </div>
          </Card>
        )}

        {/* 4. Postman / API Console */}
        {activeTool === "postman" && (
          <Card className="p-5 space-y-4">
            <Label>Postman · REST API Tester</Label>
            <div className="flex gap-2">
              <Input
                value={apiEndpoint}
                onChange={(e) => setApiEndpoint(e.target.value)}
              />
              <Button variant="primary" onClick={handleRunApi}>
                <Send className="h-4 w-4" />
                Send GET
              </Button>
            </div>
            {apiResponse && (
              <pre className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--field)] p-3 text-xs font-mono">
                {apiResponse}
              </pre>
            )}
          </Card>
        )}

        {/* 5. Sentry / Prod Telemetry */}
        {activeTool === "sentry" && (
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <Label>Sentry · Production Issue #402</Label>
                <h2 className="headline text-xl mt-0.5">
                  TypeError: Cannot read properties of undefined
                </h2>
              </div>
              <Mark color={sentryResolved ? "acid" : "coral"}>
                {sentryResolved ? "Resolved" : "Unresolved P0"}
              </Mark>
            </div>
            <pre className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--field)] p-3 text-xs font-mono">
              {`at checkoutHandler (src/app/api/checkout/route.ts:28)\nEvents: 342 | Users affected: 89`}
            </pre>
            <Button
              variant="accent"
              accentColor={sentryResolved ? "yellow" : "acid"}
              onClick={() => setSentryResolved((v) => !v)}
            >
              {sentryResolved ? "Reopen Incident" : "Mark Incident Resolved"}
            </Button>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
