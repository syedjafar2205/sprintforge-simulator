import React from "react";
import { ROLELOOP_SOCIAL_LINKS } from "../../lib/brand";

export function RoleLoopSocialLinks({ className = "" }: { className?: string }) {
  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`.trim()}>
      {ROLELOOP_SOCIAL_LINKS.map((social) => (
        <a
          key={social.id}
          href={social.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`RoleLoop on ${social.label}`}
          className="inline-flex items-center gap-1.5 rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--canvas)] px-2.5 py-1 text-[11px] font-extrabold text-[var(--ink)] hover:border-[var(--ink)] hover:bg-[var(--yellow)] transition-colors no-underline"
        >
          {social.label}
        </a>
      ))}
    </div>
  );
}
