"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Building2, CheckCircle2, Clock, KeyRound, LogOut, Plus, ShieldCheck, XCircle } from "lucide-react";
import { BackButton } from "../../components/roleloop/BackButton";
import { RoleLoopBrand } from "../../components/roleloop/RoleLoopLogo";
import { useScreenReady } from "../../components/roleloop/ScreenLoader";
import { Button, Card, Input, Label, Mark, ThemeToggle } from "../../components/roleloop/ui";

interface AdminInstitutionRow {
  id: string;
  name: string;
  code: string;
  adminEmail: string;
  city: string;
  seatLimit: number;
  planName: string;
  hasPassword?: boolean;
  studentCount: number;
  squadCount: number;
}

interface AdminApplicationRow {
  id: string;
  institutionName: string;
  adminEmail: string;
  contactName: string;
  contactPhone: string;
  city: string;
  requestedSeats: number;
  status: "pending" | "approved" | "rejected";
  approvedCode?: string;
  createdAt: string;
}

interface AdminProRequestRow {
  id: string;
  userId?: string;
  name: string;
  email: string;
  planCode: string;
  amountInr: number;
  upiReference: string;
  note?: string;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
}

interface AdminOverview {
  totalInstitutions: number;
  totalStudents: number;
  totalSquads: number;
  pendingApplicationsCount: number;
  pendingProRequestsCount?: number;
  applications: AdminApplicationRow[];
  proRequests?: AdminProRequestRow[];
  institutions: AdminInstitutionRow[];
}

function suggestCode(collegeName: string): string {
  const prefix = collegeName
    .replace(/[^a-zA-Z0-9\s]/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 5);
  return `${prefix.length >= 3 ? prefix : collegeName.slice(0, 4).toUpperCase()}-2026`;
}

export default function SuperAdminPage() {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [authorized, setAuthorized] = useState(false);
  const [adminReady, setAdminReady] = useState(false);

  useScreenReady(adminReady, "Verifying Super-Admin console...");
  const [secret, setSecret] = useState("");
  const [authErr, setAuthErr] = useState<string | null>(null);

  // Per-application editable code & seat overrides
  const [approvalDrafts, setApprovalDrafts] = useState<
    Record<string, { code: string; seats: string }>
  >({});

  // Manual commercial college provisioning
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [city, setCity] = useState("");
  const [seatLimit, setSeatLimit] = useState("500");
  const [planName, setPlanName] = useState("Commercial Campus License");
  const [notice, setNotice] = useState<string | null>(null);
  const [resetInstId, setResetInstId] = useState<string | null>(null);
  const [resetInstPassword, setResetInstPassword] = useState("");

  async function handleResetInstitutePassword(instId: string) {
    if (!resetInstPassword.trim()) return;
    setNotice(null);
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "reset_institute_password",
        institutionId: instId,
        newPassword: resetInstPassword.trim(),
      }),
    });
    const json = (await res.json()) as { overview?: AdminOverview; error?: string };
    if (!res.ok) {
      setNotice(json.error ?? "Password reset failed");
      return;
    }
    if (json.overview) setOverview(json.overview);
    setResetInstId(null);
    setResetInstPassword("");
    setNotice("Institute admin password updated.");
  }

  async function loadOverview() {
    try {
      const res = await fetch("/api/admin");
      if (res.ok) {
        const json = (await res.json()) as AdminOverview;
        setOverview(json);
        setAuthorized(true);
        const drafts: Record<string, { code: string; seats: string }> = {};
        for (const app of json.applications ?? []) {
          if (app.status === "pending") {
            drafts[app.id] = {
              code: suggestCode(app.institutionName),
              seats: String(app.requestedSeats || 14),
            };
          }
        }
        setApprovalDrafts(drafts);
      } else {
        setAuthorized(false);
      }
    } finally {
      setAdminReady(true);
    }
  }

  useEffect(() => {
    void loadOverview();
  }, []);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthErr(null);
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "login_superadmin", secret }),
    });
    if (!res.ok) {
      const d = (await res.json()) as { error?: string };
      setAuthErr(d.error ?? "Invalid Super-Admin key");
      return;
    }
    setSecret("");
    await loadOverview();
  }

  async function handleCreateCollege(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_institution",
        name,
        code,
        adminEmail,
        adminPassword,
        city,
        seatLimit: Number(seatLimit) || 500,
        planName,
      }),
    });
    const json = (await res.json()) as {
      institution?: { name: string; code: string; adminEmail: string };
      overview?: AdminOverview;
      error?: string;
    };
    if (!res.ok) {
      setNotice(json.error ?? "Failed to create institution");
      return;
    }
    if (json.overview) setOverview(json.overview);
    setNotice(
      `Licensed ${json.institution?.name} — Code: ${json.institution?.code} · Admin: ${json.institution?.adminEmail}`
    );
    setName("");
    setCode("");
    setAdminEmail("");
    setAdminPassword("");
    setCity("");
  }

  async function handleApproveApp(appId: string) {
    setNotice(null);
    const draft = approvalDrafts[appId];
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "approve_application",
        applicationId: appId,
        code: draft?.code ?? "CAMPUS-2026",
        seatLimit: Number(draft?.seats) || 14,
        planName: Number(draft?.seats) <= 20 ? "14-Seat Campus Pilot" : "Commercial Campus License",
      }),
    });
    const json = (await res.json()) as {
      institution?: { name: string; code: string; adminEmail: string };
      overview?: AdminOverview;
      error?: string;
    };
    if (!res.ok) {
      setNotice(json.error ?? "Approval failed");
      return;
    }
    if (json.overview) setOverview(json.overview);
    setNotice(
      `Approved ${json.institution?.name}! Active Code: ${json.institution?.code} (share with ${json.institution?.adminEmail})`
    );
  }

  async function handleRejectApp(appId: string) {
    setNotice(null);
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "reject_application",
        applicationId: appId,
      }),
    });
    const json = (await res.json()) as { overview?: AdminOverview };
    if (res.ok && json.overview) {
      setOverview(json.overview);
    }
  }

  async function handleReviewProRequest(
    requestId: string,
    decision: "approved" | "rejected"
  ) {
    setNotice(null);
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action:
          decision === "approved" ? "approve_pro_request" : "reject_pro_request",
        requestId,
      }),
    });
    const json = (await res.json()) as { overview?: AdminOverview; error?: string };
    if (!res.ok) {
      setNotice(json.error ?? "Could not review Pro request");
      return;
    }
    if (json.overview) setOverview(json.overview);
    setNotice(
      decision === "approved"
        ? "RoleLoop Pro (₹199/mo) activated cleanly!"
        : "Pro upgrade request rejected."
    );
  }

  async function handleLogout() {
    await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout" }),
    });
    setAuthorized(false);
    setOverview(null);
  }

  const pendingApps = (overview?.applications ?? []).filter(
    (a) => a.status === "pending"
  );

  return (
    <div className="min-h-dvh bg-[var(--paper)] text-[var(--ink)] flex flex-col overflow-x-clip">
      <header
        className="sticky top-0 z-40 flex flex-nowrap items-center justify-between gap-2 border-b-2 border-[var(--ink)] bg-[var(--surface)] px-3 sm:px-4 lg:px-8 h-[56px] pt-[env(safe-area-inset-top)]"
      >
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <BackButton fallbackHref="/" label="Lobby" hideLabelOnMobile />
          <Link
            href="/"
            className="flex items-center no-underline shrink-0"
            aria-label="RoleLoop Home"
          >
            <RoleLoopBrand size={24} />
          </Link>
          <Mark color="coral" className="hidden sm:inline-flex truncate">
            <ShieldCheck className="h-3.5 w-3.5" />
            Company Super-Admin
          </Mark>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {authorized && (
            <Button size="sm" onClick={() => void handleLogout()} aria-label="Sign Out">
              <LogOut className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">Sign Out</span>
            </Button>
          )}
          <ThemeToggle />
        </div>
      </header>

      <main className="flex-1 p-4 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
        {!authorized ? (
          <Card className="max-w-md mx-auto p-6 space-y-4 mt-10">
            <div className="space-y-1">
              <Label className="flex items-center gap-1.5">
                <KeyRound className="h-3.5 w-3.5" />
                Restricted Commercial Console
              </Label>
              <h1 className="headline text-2xl">Super-Admin Sign In</h1>
              <p className="text-xs text-[var(--ink-2)]">
                Enter your <code>ADMIN_SECRET</code> (or <code>SUPERADMIN_KEY</code>)
                to approve campus pilot requests and provision commercial college licenses.
              </p>
            </div>
            <form onSubmit={handleLogin} className="space-y-3">
              <Input
                type="password"
                placeholder="Enter Super-Admin secret key..."
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
                required
              />
              {authErr && (
                <p className="text-xs font-bold text-[var(--danger)]">{authErr}</p>
              )}
              <Button type="submit" variant="primary" className="w-full">
                Unlock Super-Admin Console
              </Button>
            </form>
          </Card>
        ) : (
          <>
            <Card variant="accent" accentColor="yellow" className="p-6 space-y-4">
              <h1 className="display text-3xl">
                Commercial Licensing &amp; Campus Approvals
              </h1>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Card className="p-4 text-center">
                  <Label>Pending Requests</Label>
                  <p className="display text-3xl mt-1 text-[var(--accent)]">
                    {overview?.pendingApplicationsCount ?? 0}
                  </p>
                </Card>
                <Card className="p-4 text-center">
                  <Label>Licensed Colleges</Label>
                  <p className="display text-3xl mt-1">
                    {overview?.totalInstitutions ?? 0}
                  </p>
                </Card>
                <Card className="p-4 text-center">
                  <Label>Total Students</Label>
                  <p className="display text-3xl mt-1">
                    {overview?.totalStudents ?? 0}
                  </p>
                </Card>
                <Card className="p-4 text-center">
                  <Label>Active Student Teams</Label>
                  <p className="display text-3xl mt-1">
                    {overview?.totalSquads ?? 0}
                  </p>
                </Card>
              </div>
            </Card>

            {notice && (
              <Card variant="accent" accentColor="acid" className="p-3.5 text-xs font-extrabold">
                {notice}
              </Card>
            )}

            {/* Pending Campus Pilot Applications Queue */}
            <Card className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label className="flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" />
                    Inbound College Leads ({pendingApps.length})
                  </Label>
                  <h2 className="headline text-xl mt-0.5">
                    Pending Campus Pilot Applications
                  </h2>
                </div>
              </div>

              {pendingApps.length === 0 ? (
                <p className="text-xs text-[var(--ink-3)]">
                  No pending college applications right now. Colleges applying on the login page appear here for 1-click approval.
                </p>
              ) : (
                <div className="space-y-3">
                  {pendingApps.map((app) => {
                    const draft = approvalDrafts[app.id] ?? {
                      code: suggestCode(app.institutionName),
                      seats: String(app.requestedSeats),
                    };
                    return (
                      <Card
                        key={app.id}
                        variant="flat"
                        className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                      >
                        <div className="space-y-1">
                          <h3 className="text-base font-extrabold">
                            {app.institutionName} ({app.city})
                          </h3>
                          <p className="text-xs text-[var(--ink-2)]">
                            <strong>{app.contactName}</strong> · {app.adminEmail} ·{" "}
                            Phone: <strong>{app.contactPhone}</strong> · Requested:{" "}
                            <strong>{app.requestedSeats} seats</strong>
                          </p>
                        </div>
                        <div className="flex flex-wrap items-end gap-2">
                          <div className="space-y-1">
                            <Label>Assign Code</Label>
                            <Input
                              value={draft.code}
                              onChange={(e) =>
                                setApprovalDrafts((prev) => ({
                                  ...prev,
                                  [app.id]: { ...draft, code: e.target.value },
                                }))
                              }
                              className="!h-9 text-xs w-36"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label>Seat Cap</Label>
                            <Input
                              type="number"
                              min={14}
                              value={draft.seats}
                              onChange={(e) =>
                                setApprovalDrafts((prev) => ({
                                  ...prev,
                                  [app.id]: { ...draft, seats: e.target.value },
                                }))
                              }
                              className="!h-9 text-xs w-24"
                            />
                          </div>
                          <Button
                            size="sm"
                            variant="accent"
                            accentColor="acid"
                            onClick={() => void handleApproveApp(app.id)}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Approve &amp; Activate
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => void handleRejectApp(app.id)}
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Reject
                          </Button>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              )}
            </Card>

            {/* Student Pro Upgrade Requests Queue (₹199/mo) */}
            <Card className="p-5 space-y-4">
              <div>
                <Label>Student Billing &amp; Activation ({overview?.pendingProRequestsCount ?? 0} Pending)</Label>
                <h2 className="headline text-xl mt-0.5">
                  RoleLoop Pro Upgrade Requests (₹199/mo)
                </h2>
              </div>
              {(overview?.proRequests ?? []).length === 0 ? (
                <p className="text-xs text-[var(--ink-3)]">
                  No student Pro activation requests submitted yet. Requests from /pricing appear here for 1-click Pro activation.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {(overview?.proRequests ?? []).map((reqItem) => (
                    <Card
                      key={reqItem.id}
                      variant="flat"
                      className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-extrabold">{reqItem.name}</span>
                          <Mark
                            color={
                              reqItem.status === "approved"
                                ? "acid"
                                : reqItem.status === "rejected"
                                  ? "coral"
                                  : "yellow"
                            }
                            className="!text-[10px]"
                          >
                            {reqItem.status.toUpperCase()} · ₹{reqItem.amountInr}/mo
                          </Mark>
                        </div>
                        <p className="text-xs text-[var(--ink-2)]">
                          Email: <strong>{reqItem.email}</strong> · Ref:{" "}
                          <strong>{reqItem.upiReference}</strong>
                          {reqItem.note ? ` · ${reqItem.note}` : ""}
                        </p>
                      </div>
                      {reqItem.status === "pending" && (
                        <div className="flex flex-wrap gap-2 shrink-0">
                          <Button
                            size="sm"
                            variant="accent"
                            accentColor="acid"
                            onClick={() => void handleReviewProRequest(reqItem.id, "approved")}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Activate Pro (₹199/mo)
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => void handleReviewProRequest(reqItem.id, "rejected")}
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Reject
                          </Button>
                        </div>
                      )}
                    </Card>
                  ))}
                </div>
              )}
            </Card>

            {/* Manual Direct License Provisioning */}
            <Card className="p-5 space-y-4">
              <div>
                <Label>Direct B2B Onboarding</Label>
                <h2 className="headline text-xl mt-0.5">
                  Provision New Institution License Manually
                </h2>
              </div>
              <form
                onSubmit={handleCreateCollege}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 items-end"
              >
                <div className="space-y-1">
                  <Label>Institution Name</Label>
                  <Input
                    placeholder="e.g., Anna University"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label>Invite / License Code</Label>
                  <Input
                    placeholder="e.g., ANNA-2026"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label>Placement Officer Email</Label>
                  <Input
                    type="email"
                    placeholder="placement@annauniv.edu"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label>Admin Password</Label>
                  <Input
                    type="password"
                    minLength={8}
                    placeholder="Set institute password"
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label>City</Label>
                  <Input
                    placeholder="e.g., Chennai"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label>Seat Cap &amp; Create</Label>
                  <div className="flex gap-2">
                    <Input
                      type="number"
                      min={14}
                      value={seatLimit}
                      onChange={(e) => setSeatLimit(e.target.value)}
                      required
                    />
                    <Button type="submit" variant="primary" className="shrink-0">
                      <Plus className="h-4 w-4" />
                      Create
                    </Button>
                  </div>
                </div>
              </form>
            </Card>

            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Building2 className="h-5 w-5" />
                <h2 className="headline text-xl">Active Institution Licenses</h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(overview?.institutions ?? []).map((inst) => (
                  <Card key={inst.id} className="p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <Mark color="yellow">{inst.code}</Mark>
                      <Mark color="mint">
                        Seats: {inst.studentCount} / {inst.seatLimit}
                      </Mark>
                    </div>
                    <h3 className="text-base font-extrabold">
                      {inst.name} ({inst.city})
                    </h3>
                    <p className="text-xs text-[var(--ink-2)]">
                      Admin: <strong>{inst.adminEmail}</strong> · Plan:{" "}
                      {inst.planName} · Squads: {inst.squadCount}
                    </p>
                    {resetInstId === inst.id ? (
                      <div className="flex gap-1.5 pt-1">
                        <Input
                          type="password"
                          placeholder="New admin password (8+ chars, A1)..."
                          value={resetInstPassword}
                          onChange={(e) => setResetInstPassword(e.target.value)}
                          className="!h-8 text-xs"
                        />
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => void handleResetInstitutePassword(inst.id)}
                        >
                          Save
                        </Button>
                      </div>
                    ) : (
                      <div className="pt-1">
                        <Button
                          size="sm"
                          onClick={() => {
                            setResetInstId(inst.id);
                            setResetInstPassword("");
                          }}
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                          Reset Admin Password
                        </Button>
                      </div>
                    )}
                  </Card>
                ))}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
