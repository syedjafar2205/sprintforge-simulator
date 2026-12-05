"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Building2, KeyRound, LogOut, Plus, ShieldCheck } from "lucide-react";
import { Button, Card, Input, Label, Mark, ThemeToggle } from "../../components/jellykit/ui";

interface AdminInstitutionRow {
  id: string;
  name: string;
  code: string;
  adminEmail: string;
  city: string;
  seatLimit: number;
  planName: string;
  studentCount: number;
  squadCount: number;
}

interface AdminOverview {
  totalInstitutions: number;
  totalStudents: number;
  totalSquads: number;
  institutions: AdminInstitutionRow[];
}

export default function SuperAdminPage() {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [authorized, setAuthorized] = useState(false);
  const [secret, setSecret] = useState("");
  const [authErr, setAuthErr] = useState<string | null>(null);

  // Create new commercial college license
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [city, setCity] = useState("");
  const [seatLimit, setSeatLimit] = useState("500");
  const [planName, setPlanName] = useState("Commercial Campus License");
  const [notice, setNotice] = useState<string | null>(null);

  async function loadOverview() {
    const res = await fetch("/api/admin");
    if (res.ok) {
      const json = (await res.json()) as AdminOverview;
      setOverview(json);
      setAuthorized(true);
    } else {
      setAuthorized(false);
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
        name,
        code,
        adminEmail,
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
    setCity("");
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

  return (
    <div className="min-h-screen bg-[var(--paper)] text-[var(--ink)] flex flex-col">
      <header
        className="sticky top-0 z-30 flex items-center justify-between border-b-2 border-[var(--ink)] bg-[var(--surface)] px-4 lg:px-8"
        style={{ height: "var(--header-height)" }}
      >
        <div className="flex items-center gap-3">
          <Link href="/" className="mark text-sm font-black px-2 py-1 no-underline">
            SPRINTFORGE
          </Link>
          <Mark color="coral">
            <ShieldCheck className="h-3.5 w-3.5" />
            Company Super-Admin
          </Mark>
        </div>
        <div className="flex items-center gap-2">
          {authorized && (
            <Button size="sm" onClick={() => void handleLogout()}>
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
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
                Enter your <code>ADMIN_SECRET</code> (or <code>SESSION_SECRET</code>)
                to provision commercial college licenses and seat caps.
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
                Commercial Licensing &amp; Institution Provisioning
              </h1>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
                  <Label>Active Squads</Label>
                  <p className="display text-3xl mt-1">
                    {overview?.totalSquads ?? 0}
                  </p>
                </Card>
              </div>
            </Card>

            <Card className="p-5 space-y-4">
              <div>
                <Label>Onboard Paying College / Bootcamp</Label>
                <h2 className="headline text-xl mt-0.5">
                  Provision New Institution License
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
                  <Label>City</Label>
                  <Input
                    placeholder="e.g., Chennai"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label>Licensed Seat Cap</Label>
                  <Input
                    type="number"
                    min={10}
                    value={seatLimit}
                    onChange={(e) => setSeatLimit(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label>Plan Tier</Label>
                  <div className="flex gap-2">
                    <Input
                      value={planName}
                      onChange={(e) => setPlanName(e.target.value)}
                      required
                    />
                    <Button type="submit" variant="primary" className="shrink-0">
                      <Plus className="h-4 w-4" />
                      Create
                    </Button>
                  </div>
                </div>
              </form>
              {notice && (
                <Card variant="accent" accentColor="acid" className="p-3 text-xs font-extrabold">
                  {notice}
                </Card>
              )}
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
                      Admin Login: <strong>{inst.adminEmail}</strong> · Plan:{" "}
                      {inst.planName} · Squads: {inst.squadCount}
                    </p>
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
