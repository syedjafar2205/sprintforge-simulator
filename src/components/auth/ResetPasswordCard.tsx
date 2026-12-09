"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Loader2 } from "lucide-react";
import { RoleLoopBrand } from "../roleloop/RoleLoopLogo";
import { Button, Card, Input, Label } from "../roleloop/ui";

export interface ResetPasswordCardProps {
  initialEmail?: string;
  accountType?: "student" | "institute";
  onReturnToLogin?: () => void;
  returnHref?: string;
  showBrandHeader?: boolean;
}

export function ResetPasswordCard({
  initialEmail = "",
  accountType = "student",
  onReturnToLogin,
  returnHref = "/",
  showBrandHeader = true,
}: ResetPasswordCardProps) {
  const [email, setEmail] = useState(initialEmail);
  const [stage, setStage] = useState<"request" | "otp" | "done">("request");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [busy, setBusy] = useState<"request" | "confirm" | null>(null);
  const [sentMessage, setSentMessage] = useState<string | null>(null);
  const [devPreviewCode, setDevPreviewCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleRequestReset(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(null);
    setBusy("request");
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "forgot_password_request",
          email: email.trim(),
          accountType,
        }),
      });
      const data = (await res.json()) as {
        message?: string;
        devPreviewCode?: string;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "Could not send password reset code.");
        setBusy(null);
        return;
      }
      setSentMessage(
        data.message ??
          "Please check your email for your 6-digit code to reset your password."
      );
      setDevPreviewCode(data.devPreviewCode ?? null);
      setStage("otp");
      setBusy(null);
    } catch {
      setError("Network error while requesting password reset. Please try again.");
      setBusy(null);
    }
  }

  async function handleConfirmReset(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(null);
    setBusy("confirm");
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "forgot_password_confirm",
          email: email.trim(),
          accountType,
          otp: otp.trim(),
          newPassword,
        }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not verify reset code.");
        setBusy(null);
        return;
      }
      setSentMessage(
        data.message ?? "Your password has been updated. You can log in now."
      );
      setStage("done");
      setOtp("");
      setNewPassword("");
      setDevPreviewCode(null);
      setBusy(null);
    } catch {
      setError("Network error while updating password. Please try again.");
      setBusy(null);
    }
  }

  return (
    <Card className="w-full max-w-md mx-auto p-6 sm:p-8 bg-[var(--surface)] space-y-5">
      {showBrandHeader && (
        <div className="flex justify-center">
          <RoleLoopBrand size={28} />
        </div>
      )}

      <div className="space-y-1">
        <h2 className="headline text-2xl sm:text-3xl tracking-tight text-[var(--ink)]">
          Reset password
        </h2>
        {accountType === "institute" && (
          <p className="text-xs font-bold text-[var(--ink-3)]">
            Institute Admin Portal
          </p>
        )}
      </div>

      {stage !== "done" ? (
        <form
          onSubmit={stage === "request" ? handleRequestReset : handleConfirmReset}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <Label htmlFor="reset-email">Email address</Label>
            <Input
              id="reset-email"
              type="email"
              placeholder="email@domain.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (stage === "otp") {
                  setStage("request");
                  setSentMessage(null);
                  setDevPreviewCode(null);
                }
              }}
              required
            />
          </div>

          {stage === "request" ? (
            <Button
              type="submit"
              variant="accent"
              accentColor="blue"
              size="lg"
              disabled={Boolean(busy)}
              className="w-full justify-center"
            >
              {busy === "request" ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Sending reset code...
                </>
              ) : (
                "Send reset code"
              )}
            </Button>
          ) : (
            <div className="space-y-3">
              <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--mint)]/35 p-3.5 space-y-1">
                <p className="text-xs font-black text-[var(--ink)]">
                  Reset code sent
                </p>
                <p className="text-xs font-semibold text-[var(--ink-2)] leading-relaxed">
                  {sentMessage}
                </p>
                {devPreviewCode && (
                  <p className="text-[11px] font-black text-[var(--ink)] pt-1">
                    Local preview code:{" "}
                    <span className="font-mono bg-[var(--surface)] px-1.5 py-0.5 rounded border border-[var(--ink)]">
                      {devPreviewCode}
                    </span>
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reset-otp">6-digit reset code</Label>
                <Input
                  id="reset-otp"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="Enter 6-digit code"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reset-new-password">New password</Label>
                <Input
                  id="reset-new-password"
                  type="password"
                  autoComplete="off"
                  data-lpignore="true"
                  data-form-type="other"
                  minLength={8}
                  placeholder="Enter new password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </div>

              <Button
                type="submit"
                variant="accent"
                accentColor="blue"
                size="lg"
                disabled={Boolean(busy)}
                className="w-full justify-center"
              >
                {busy === "confirm" ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Updating password...
                  </>
                ) : (
                  "Verify code & update password"
                )}
              </Button>
            </div>
          )}

          {error && (
            <p className="text-xs font-bold text-[var(--danger)]">{error}</p>
          )}
        </form>
      ) : (
        <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--mint)]/45 p-4 flex items-start gap-2.5">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-[var(--ink)] mt-0.5" />
          <div className="space-y-1">
            <p className="text-sm font-black text-[var(--ink)]">
              Password updated
            </p>
            <p className="text-xs font-semibold text-[var(--ink-2)]">
              {sentMessage}
            </p>
          </div>
        </div>
      )}

      {onReturnToLogin ? (
        <Button
          type="button"
          variant="default"
          onClick={onReturnToLogin}
          className="w-full justify-center bg-[var(--paper-2)]"
        >
          <ArrowLeft className="h-4 w-4" />
          Return to log in
        </Button>
      ) : (
        <Link
          href={returnHref}
          className="btn press w-full justify-center bg-[var(--paper-2)]"
        >
          <ArrowLeft className="h-4 w-4" />
          Return to log in
        </Link>
      )}
    </Card>
  );
}
