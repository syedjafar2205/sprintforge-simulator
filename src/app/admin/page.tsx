"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Building2, CheckCircle2, Clock, KeyRound, Loader2, LogOut, Plus, RotateCcw, ShieldCheck, Trash2, XCircle } from "lucide-react";
import { BackButton } from "../../components/roleloop/BackButton";
import { RoleLoopBrand } from "../../components/roleloop/RoleLoopLogo";
import { useScreenReady, useScreenTransition } from "../../components/roleloop/ScreenLoader";
import { Button, Card, Input, Label, Mark } from "../../components/roleloop/ui";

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

interface AdminOverview {
  totalInstitutions: number;
  totalStudents: number;
  totalSquads: number;
  pendingApplicationsCount: number;
  applications: AdminApplicationRow[];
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
  const { triggerScreenLoad } = useScreenTransition();
  const [secret, setSecret] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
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
  const [confirmRemoveInstId, setConfirmRemoveInstId] = useState<string | null>(null);
  const [removingInstId, setRemovingInstId] = useState<string | null>(null);
  const [confirmDay1Reset, setConfirmDay1Reset] = useState(false);
  const [resettingDay1, setResettingDay1] = useState(false);
  const [confirmKeepAccountsReset, setConfirmKeepAccountsReset] = useState(false);
  const [resettingKeepAccounts, setResettingKeepAccounts] = useState(false);
  const [resetProgressEmail, setResetProgressEmail] = useState("");
  const [grantEmail, setGrantEmail] = useState("");
  const [grantDays, setGrantDays] = useState("365");
  const [grantBusy, setGrantBusy] = useState(false);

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
    if (authBusy) return;
    setAuthErr(null);
    setAuthBusy(true);
    triggerScreenLoad("Validating Super-Admin secret...");
    try {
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
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleRemoveInstitution(instId: string, instName: string) {
    if (removingInstId) return;
    setRemovingInstId(instId);
    setNotice(null);
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "remove_institution",
          institutionId: instId,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        removedName?: string;
        overview?: AdminOverview;
        error?: string;
      };
      if (!res.ok) {
        setNotice(json.error ?? "Failed to remove institution");
        return;
      }
      if (json.overview) setOverview(json.overview);
      setConfirmRemoveInstId(null);
      setNotice(`Removed institution: ${json.removedName ?? instName}.`);
    } finally {
      setRemovingInstId(null);
    }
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

  async function handleGrantProByEmail(e: React.FormEvent) {
    e.preventDefault();
    if (grantBusy || !grantEmail.trim()) return;
    setGrantBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "grant_pro_access",
          email: grantEmail.trim(),
          durationDays: Number(grantDays) || 365,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        granted?: {
          email: string;
          name: string;
          durationDays: number;
          proExpiresAt: string;
        };
        overview?: AdminOverview;
        error?: string;
      };
      if (!res.ok || !json.ok || !json.granted) {
        setNotice(json.error ?? "Failed to grant Pro access");
        return;
      }
      if (json.overview) setOverview(json.overview);
      setNotice(
        `Granted RoleLoop Pro (${json.granted.durationDays} days) to ${json.granted.name} (${json.granted.email}). Sign out and sign back in on that account once to refresh its session.`
      );
      setGrantEmail("");
    } finally {
      setGrantBusy(false);
    }
  }

  async function handleResetUsersProgressDay1(singleEmail?: string) {
    if (resettingKeepAccounts) return;
    setResettingKeepAccounts(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reset_users_progress_day1",
          ...(singleEmail?.trim() ? { email: singleEmail.trim() } : {}),
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        resetUsersCount?: number;
        scope?: "all" | "single";
        email?: string;
        overview?: AdminOverview;
        error?: string;
      };
      if (!res.ok) {
        setNotice(json.error ?? "Failed to reset user progress");
        return;
      }
      if (json.overview) setOverview(json.overview);
      setConfirmKeepAccountsReset(false);
      if (singleEmail) setResetProgressEmail("");
      setNotice(
        json.scope === "single"
          ? `Reset progress to Day 1 for ${json.email} (account, password & plan kept intact).`
          : `Reset progress to Day 1 for ${json.resetUsersCount ?? 0} user account(s) — logins, passwords & paid plans kept intact.`
      );
    } finally {
      setResettingKeepAccounts(false);
    }
  }

  async function handleResetAllCustomersDay1() {
    if (resettingDay1) return;
    setResettingDay1(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset_all_customers_day1" }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        wipedCustomersCount?: number;
        overview?: AdminOverview;
        error?: string;
      };
      if (!res.ok) {
        setNotice(json.error ?? "Failed to reset environment");
        return;
      }
      if (json.overview) setOverview(json.overview);
      setConfirmDay1Reset(false);
      setNotice(
        `Reset complete: cleared ${json.wipedCustomersCount ?? 0} test/registered accounts to clean Day 1 state.`
      );
    } finally {
      setResettingDay1(false);
    }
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
        className="sticky top-0 z-40 border-b-2 border-[var(--ink)] bg-[var(--surface)] pt-[env(safe-area-inset-top)]"
      >
        <div className="max-w-6xl w-full mx-auto flex flex-nowrap items-center justify-between gap-2 px-3 sm:px-6 lg:px-8 h-[56px]">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <BackButton fallbackHref="/" label="Home" hideLabelOnMobile />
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
          <div className="flex items-center gap-2 shrink-0">
            {authorized && (
              <Button size="sm" onClick={() => void handleLogout()} aria-label="Sign Out">
                <LogOut className="h-3.5 w-3.5 shrink-0" />
                <span>Sign Out</span>
              </Button>
            )}
          </div>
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
                autoComplete="off"
                data-lpignore="true"
                placeholder="Enter Super-Admin secret key..."
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
                required
              />
              {authErr && (
                <p className="text-xs font-bold text-[var(--danger)]">{authErr}</p>
              )}
              <Button type="submit" variant="primary" disabled={authBusy} className="w-full justify-center">
                {authBusy ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Validating...
                  </>
                ) : (
                  "Unlock Super-Admin Console"
                )}
              </Button>
            </form>
          </Card>
        ) : (
          <>
            <Card variant="accent" accentColor="surface" className="p-6 space-y-4 border-l-4 border-l-[var(--accent)]">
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

            {/* Automated Payment Gateway Status */}
            <Card className="p-5 space-y-2">
              <Label>Automated Payment Gateway</Label>
              <h2 className="headline text-xl mt-0.5">
                RoleLoop Pro Checkout (₹199/mo)
              </h2>
              <p className="text-xs text-[var(--ink-2)]">
                Student Pro subscriptions are automatically verified and activated via signed payment
                gateway checkout and webhooks—no manual approval queue needed.
              </p>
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
                    autoComplete="off"
                    data-lpignore="true"
                    minLength={8}
                    placeholder="Create password"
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
                          autoComplete="off"
                          data-lpignore="true"
                          placeholder="Enter new password"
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
                      <div className="flex flex-wrap items-center gap-2 pt-1">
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
                        {inst.code !== "OPEN-COHORT" &&
                          (confirmRemoveInstId === inst.id ? (
                            <div className="flex items-center gap-1.5">
                              <Button
                                size="sm"
                                variant="default"
                                onClick={() => setConfirmRemoveInstId(null)}
                                disabled={removingInstId === inst.id}
                              >
                                Cancel
                              </Button>
                              <Button
                                size="sm"
                                variant="accent"
                                accentColor="coral"
                                disabled={removingInstId === inst.id}
                                onClick={() => void handleRemoveInstitution(inst.id, inst.name)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                {removingInstId === inst.id ? "Removing..." : "Confirm Remove"}
                              </Button>
                            </div>
                          ) : (
                            <Button
                              size="sm"
                              onClick={() => setConfirmRemoveInstId(inst.id)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Remove
                            </Button>
                          ))}
                      </div>
                    )}
                  </Card>
                ))}
              </div>
            </section>

            {/* Grant Full Pro Access by Email (Owner / VIP / Manual Unlock Without Payment) */}
            <Card variant="accent" accentColor="surface" className="p-5 space-y-3 border-l-4 border-l-[var(--accent)]">
              <div className="space-y-1">
                <Label className="flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Manual Pro Activation · Zero Payment
                </Label>
                <h2 className="headline text-lg">
                  Grant Pro Access by Email
                </h2>
                <p className="text-xs text-[var(--ink-2)]">
                  Unlock full RoleLoop Pro access (all 100 projects, 12 visual tracks, 10 Qualifier mocks, 14 roles &amp; Company Tools) for your own live account or any registered student email without Razorpay payment. After granting, sign out and sign back in once on that account.
                </p>
              </div>
              <form
                onSubmit={(e) => void handleGrantProByEmail(e)}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
              >
                <div className="sm:col-span-6 space-y-1">
                  <Label htmlFor="admin-grant-pro-email">Registered Student Email</Label>
                  <Input
                    id="admin-grant-pro-email"
                    type="email"
                    required
                    placeholder="e.g. roleloop.support@gmail.com"
                    value={grantEmail}
                    onChange={(e) => setGrantEmail(e.target.value)}
                  />
                </div>
                <div className="sm:col-span-3 space-y-1">
                  <Label htmlFor="admin-grant-pro-days">Duration</Label>
                  <select
                    id="admin-grant-pro-days"
                    value={grantDays}
                    onChange={(e) => setGrantDays(e.target.value)}
                    className="h-10 w-full rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--canvas)] px-2.5 text-xs font-extrabold text-[var(--ink)]"
                  >
                    <option value="30">30 Days (1 Month)</option>
                    <option value="90">90 Days (3 Months)</option>
                    <option value="365">365 Days (1 Year)</option>
                    <option value="1825">1825 Days (5 Years)</option>
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={grantBusy || !grantEmail.trim()}
                    className="w-full !h-10 text-xs justify-center"
                  >
                    {grantBusy ? "Activating..." : "Grant Full Pro Access"}
                  </Button>
                </div>
              </form>
            </Card>

            {/* Non-Destructive User Progress Reset to Day 1 (Keeps Accounts, Passwords & Plans) */}
            <Card variant="accent" accentColor="mint" className="p-5 space-y-3">
              <div className="space-y-1">
                <Label className="flex items-center gap-1.5">
                  <RotateCcw className="h-3.5 w-3.5" />
                  Keep Accounts · Restart Progress
                </Label>
                <h2 className="headline text-lg">
                  Reset User Progress to Day 1 (Keep Accounts &amp; Logins)
                </h2>
                <p className="text-xs text-[var(--ink-2)]">
                  Does <strong>NOT delete</strong> any user account, email, password, or Pro plan. Resets sprint progress, selected project, and selected role back to Day 1 so users pick their project &amp; role fresh from My Role Workspace.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end pt-1">
                <div className="sm:col-span-6 space-y-1">
                  <Label htmlFor="admin-reset-progress-email">Optional: Reset Single Student Email</Label>
                  <Input
                    id="admin-reset-progress-email"
                    type="email"
                    placeholder="Leave empty or enter student@email.com..."
                    value={resetProgressEmail}
                    onChange={(e) => setResetProgressEmail(e.target.value)}
                  />
                </div>
                <div className="sm:col-span-6 flex flex-wrap gap-2 justify-end">
                  <Button
                    type="button"
                    size="sm"
                    disabled={resettingKeepAccounts || !resetProgressEmail.trim()}
                    onClick={() => void handleResetUsersProgressDay1(resetProgressEmail)}
                    className="!h-10 text-xs"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset This Student to Day 1
                  </Button>
                  {confirmKeepAccountsReset ? (
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => setConfirmKeepAccountsReset(false)}
                        disabled={resettingKeepAccounts}
                        className="!h-10 text-xs"
                      >
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="primary"
                        disabled={resettingKeepAccounts}
                        onClick={() => void handleResetUsersProgressDay1()}
                        className="!h-10 text-xs"
                      >
                        {resettingKeepAccounts ? "Resetting..." : "Confirm Reset All Users (Keep Accounts)"}
                      </Button>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="accent"
                      accentColor="yellow"
                      onClick={() => setConfirmKeepAccountsReset(true)}
                      className="!h-10 text-xs"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reset All Users to Day 1 (Keep Accounts)
                    </Button>
                  )}
                </div>
              </div>
            </Card>

            {/* Environment Reset to Clean Day-1 State */}
            <Card variant="accent" accentColor="coral" className="p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <Label className="flex items-center gap-1.5">
                    <RotateCcw className="h-3.5 w-3.5" />
                    Fresh College Pitch / Clean Day-1 Reset
                  </Label>
                  <h2 className="headline text-lg">
                    Wipe Test &amp; Registered Accounts to Clean Day-1 State
                  </h2>
                  <p className="text-xs text-[var(--ink-2)]">
                    Clears all registered test/customer accounts, trial IP locks, and rolling squads back to a clean Day-1 state.
                  </p>
                </div>
                {confirmDay1Reset ? (
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      size="sm"
                      onClick={() => setConfirmDay1Reset(false)}
                      disabled={resettingDay1}
                    >
                      Cancel
                    </Button>
                    <Button
                      size="sm"
                      variant="primary"
                      disabled={resettingDay1}
                      onClick={() => void handleResetAllCustomersDay1()}
                    >
                      {resettingDay1 ? "Resetting..." : "Confirm Wipe & Reset to Day 1"}
                    </Button>
                  </div>
                ) : (
                  <Button
                    size="sm"
                    variant="accent"
                    accentColor="yellow"
                    onClick={() => setConfirmDay1Reset(true)}
                    className="shrink-0"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset All to Day 1
                  </Button>
                )}
              </div>
            </Card>
          </>
        )}
      </main>
    </div>
  );
}
