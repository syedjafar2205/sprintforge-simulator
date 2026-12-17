"use client";

import React, { useState } from "react";
import {
  Building2,
  Check,
  Copy,
  GraduationCap,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Save,
  UserCheck,
  X,
} from "lucide-react";
import { Button, Card, Input, Label, Mark } from "../roleloop/ui";
import {
  COLLEGE_PROGRAM_CATALOG,
  INSTITUTE_DESIGNATIONS,
  getProgramSpec,
  type CollegeProgramType,
} from "../../domain/college-programs";
import type { Institution } from "../../domain/types";

export function InstituteProfileCard({
  institution,
  enrolledStudents,
  busy,
  onSaveProfile,
}: {
  institution: Institution;
  enrolledStudents: number;
  busy: boolean;
  onSaveProfile: (patch: {
    programType: CollegeProgramType;
    offeredCourses: string[];
    contactName: string;
    contactPhone: string;
    designation: string;
    affiliation: string;
    city: string;
  }) => Promise<void>;
}) {
  const spec = getProgramSpec(institution.programType);
  const currentCourses =
    institution.offeredCourses && institution.offeredCourses.length > 0
      ? institution.offeredCourses
      : spec.courses.slice(0, 5);

  const [editing, setEditing] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [programType, setProgramType] = useState<CollegeProgramType>(
    institution.programType ?? "btech"
  );
  const [offeredCourses, setOfferedCourses] = useState<string[]>(currentCourses);
  const [contactName, setContactName] = useState(institution.contactName ?? "Placement Officer");
  const [contactPhone, setContactPhone] = useState(institution.contactPhone ?? "");
  const [designation, setDesignation] = useState(
    institution.designation ?? INSTITUTE_DESIGNATIONS[0]!
  );
  const [affiliation, setAffiliation] = useState(institution.affiliation ?? "");
  const [city, setCity] = useState(institution.city ?? "");

  function handleCopyCode() {
    navigator.clipboard?.writeText(institution.code).catch(() => {});
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1800);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    await onSaveProfile({
      programType,
      offeredCourses,
      contactName,
      contactPhone,
      designation,
      affiliation,
      city,
    });
    setEditing(false);
  }

  const seatLimit = institution.seatLimit ?? 100;
  const seatPct = Math.min(100, Math.round((enrolledStudents / Math.max(1, seatLimit)) * 100));

  return (
    <Card className="p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Label className="inline-flex items-center gap-1.5 text-[#4F46E5]">
              <GraduationCap className="h-3.5 w-3.5" />
              Official Institution Profile
            </Label>
            <Mark color={institution.programType === "degree" ? "mint" : "blue"}>
              {spec.shortLabel}
            </Mark>
            <Mark color="surface">{spec.durationLabel}</Mark>
          </div>
          <h2 className="headline text-base sm:text-lg truncate">
            {institution.name}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopyCode}
            className="btn press min-h-[38px] sm:!h-8 text-xs font-mono"
          >
            {copiedCode ? (
              <Check className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copiedCode ? "Code Copied!" : `Join Code: ${institution.code}`}
          </button>
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="btn press min-h-[38px] sm:!h-8 text-xs"
          >
            {editing ? <X className="h-3.5 w-3.5" /> : <Pencil className="h-3.5 w-3.5" />}
            {editing ? "Cancel" : "Edit Details"}
          </button>
        </div>
      </div>

      {!editing ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
            <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--paper-2)] p-3 space-y-0.5">
              <p className="font-mono text-[10px] font-bold uppercase text-[var(--ink-3)] flex items-center gap-1">
                <UserCheck className="h-3 w-3" /> Coordinator
              </p>
              <p className="font-extrabold text-[var(--ink)] truncate">
                {institution.contactName || "Placement Cell"}
              </p>
              <p className="text-[11px] font-semibold text-[var(--ink-2)] truncate">
                {institution.designation || "Training & Placement Officer (TPO)"}
              </p>
            </div>

            <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--paper-2)] p-3 space-y-0.5">
              <p className="font-mono text-[10px] font-bold uppercase text-[var(--ink-3)] flex items-center gap-1">
                <Mail className="h-3 w-3" /> Official Contact
              </p>
              <p className="font-extrabold text-[var(--ink)] truncate">{institution.adminEmail}</p>
              <p className="text-[11px] font-semibold text-[var(--ink-2)] flex items-center gap-1">
                <Phone className="h-3 w-3 shrink-0" />
                {institution.contactPhone || "Not added yet"}
              </p>
            </div>

            <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--paper-2)] p-3 space-y-0.5">
              <p className="font-mono text-[10px] font-bold uppercase text-[var(--ink-3)] flex items-center gap-1">
                <Building2 className="h-3 w-3" /> Affiliation &amp; City
              </p>
              <p className="font-extrabold text-[var(--ink)] truncate">
                {institution.affiliation || "Autonomous / Affiliated College"}
              </p>
              <p className="text-[11px] font-semibold text-[var(--ink-2)] flex items-center gap-1">
                <MapPin className="h-3 w-3 shrink-0" />
                {institution.city || "India"}
              </p>
            </div>

            <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--paper-2)] p-3 space-y-1">
              <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase text-[var(--ink-3)]">
                <span>Seat License</span>
                <span className="text-[#4F46E5]">{seatPct}%</span>
              </div>
              <p className="font-extrabold text-[var(--ink)]">
                {enrolledStudents} / {seatLimit} students
              </p>
              <div className="h-1.5 w-full rounded-full bg-[var(--surface-2)] overflow-hidden">
                <div className="h-full rounded-full bg-[#4F46E5]" style={{ width: `${seatPct}%` }} />
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="font-mono text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--ink-3)]">
              Active Courses / Branches ({spec.yearsList.join(" · ")})
            </p>
            <div className="flex flex-wrap gap-1.5">
              {currentCourses.map((course) => (
                <span
                  key={course}
                  className="rounded-full border border-[#4F46E5]/30 bg-[#EEF2FF] dark:bg-[#312E81]/45 px-2.5 py-0.5 text-[11px] font-extrabold text-[#3730A3] dark:text-[#C7D2FE]"
                >
                  {course}
                </span>
              ))}
            </div>
          </div>
        </>
      ) : (
        <form onSubmit={handleSave} className="space-y-3 rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] p-3.5">
          <div className="space-y-1.5">
            <Label>College Program Type</Label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(["btech", "degree", "both"] as const).map((pType) => {
                const pSpec = COLLEGE_PROGRAM_CATALOG[pType];
                const active = programType === pType;
                return (
                  <button
                    key={pType}
                    type="button"
                    onClick={() => {
                      setProgramType(pType);
                      setOfferedCourses(pSpec.courses.slice(0, 5));
                    }}
                    className={`min-h-[44px] rounded-lg border-2 px-3 py-2 text-left cursor-pointer transition-colors ${
                      active
                        ? "border-[var(--ink)] bg-[#4F46E5] text-white"
                        : "border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink)]"
                    }`}
                  >
                    <span className="block text-xs font-black">{pSpec.shortLabel}</span>
                    <span className="block text-[10px] opacity-85">{pSpec.durationLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Courses / Branches Offered</Label>
            <div className="flex flex-wrap gap-1.5">
              {COLLEGE_PROGRAM_CATALOG[programType].courses.map((course) => {
                const selected = offeredCourses.includes(course);
                return (
                  <button
                    key={course}
                    type="button"
                    onClick={() =>
                      setOfferedCourses((prev) =>
                        prev.includes(course)
                          ? prev.length > 1
                            ? prev.filter((c) => c !== course)
                            : prev
                          : [...prev, course]
                      )
                    }
                    className={`min-h-[34px] rounded-full border px-2.5 py-1 text-xs font-bold cursor-pointer ${
                      selected
                        ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--surface)]"
                        : "border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink-2)]"
                    }`}
                  >
                    {selected ? "✓ " : "+ "}
                    {course}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            <div className="space-y-1">
              <Label>Coordinator / TPO Name</Label>
              <Input
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                className="text-base sm:text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label>Designation</Label>
              <select
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                className="w-full min-h-[40px] rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--surface)] px-2.5 py-2 text-base sm:text-xs font-bold"
              >
                {INSTITUTE_DESIGNATIONS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label>Phone Number</Label>
              <Input
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="text-base sm:text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label>University Affiliation / NAAC</Label>
              <Input
                value={affiliation}
                onChange={(e) => setAffiliation(e.target.value)}
                placeholder="e.g., Autonomous / JNTU / NAAC A+"
                className="text-base sm:text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label>City</Label>
              <Input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="text-base sm:text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" size="sm" onClick={() => setEditing(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={busy}>
              <Save className="h-3.5 w-3.5" />
              Save Institution Details
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}
