import React from "react";
import { Loader2 } from "lucide-react";

export default function GlobalLoading() {
  return (
    <div className="min-h-screen bg-[var(--paper)] text-[var(--ink)] flex flex-col items-center justify-center p-6">
      <div className="card p-6 flex items-center gap-3">
        <Loader2 className="h-5 w-5 animate-spin text-[var(--accent)]" />
        <span className="text-sm font-extrabold tracking-tight">
          Loading SprintForge workspace...
        </span>
      </div>
    </div>
  );
}
