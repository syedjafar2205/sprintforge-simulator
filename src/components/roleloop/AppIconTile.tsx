import React from "react";

export type AppIconName =
  // Navigation & Core Product
  | "home"
  | "dashboard"
  | "roadmap"
  | "visual_hub"
  | "ai_academy"
  | "playground"
  | "ai_studio"
  | "workflows"
  | "agent_guide"
  | "my_work"
  | "coding_arena"
  | "projects"
  | "team"
  | "work_tools"
  | "qualifier"
  | "interviews"
  | "portfolio"
  // Category Tabs
  | "cat_all"
  | "cat_learn"
  | "cat_ai_suite"
  | "cat_practice"
  | "cat_hired"
  // 7 Work Tools
  | "api_sandbox"
  | "db_studio"
  | "pr_gate"
  | "sprint_board"
  | "ui_spec"
  | "copy_studio"
  | "bug_monitor"
  // Status, Empty States & Misc
  | "deploy"
  | "security"
  | "empty_inbox"
  | "no_results"
  | "error_404"
  | "email_verified"
  | "welcome_wave"
  | "learning_streak"
  | "quiz_answer"
  | "candidate_match"
  | "badge_unlocked"
  | "step_progress"
  | "bell_ring"
  | "ai_chat";

interface IconTileSpec {
  glyph: () => React.ReactNode;
  gradient: string;
  glow?: string;
  fg?: string;
}

/**
 * Bold solid-filled, two-tone 24×24 vector glyphs matching the chunky visual weight
 * of LanguageIconBar (Java, Python, SQL, Cloud, Data Eng). Zero SVG defs/masks/IDs,
 * zero runtime fetches, crystal-clear from 18px tabs up to 52px hero tiles.
 */
const GLYPHS = {
  house: () => (
    <>
      <path d="M12 2.4L3 9.7c-.5.4-.8 1-.8 1.6V19c0 1.4 1.1 2.5 2.5 2.5h4.3v-5.2c0-.9.7-1.6 1.6-1.6h2.8c.9 0 1.6.7 1.6 1.6v5.2h4.3c1.4 0 2.5-1.1 2.5-2.5v-7.7c0-.6-.3-1.2-.8-1.6L12 2.4z" fill="currentColor" />
      <rect x="9.8" y="15.2" width="4.4" height="6.3" rx="1.2" fill="currentColor" opacity="0.38" />
    </>
  ),
  map: () => (
    <>
      <path d="M3 6.2c0-.6.3-1.1.9-1.4L8.5 3v16.2l-4.1 1.7C3.7 21.2 3 20.7 3 19.9V6.2z" fill="currentColor" opacity="0.62" />
      <path d="M8.5 3l7 2.4V21l-7-1.8V3z" fill="currentColor" />
      <path d="M15.5 5.4l4.1-1.9c.7-.3 1.4.2 1.4 1v13.8c0 .6-.3 1.1-.9 1.4L15.5 21V5.4z" fill="currentColor" opacity="0.52" />
      <circle cx="12" cy="10.2" r="2.1" fill="currentColor" opacity="0.28" />
    </>
  ),
  layers: () => (
    <>
      <path d="M12 13.7L3.1 18.2c-.5.2-.5.9 0 1.1l8 3.9c.6.3 1.2.3 1.8 0l8-3.9c.5-.2.5-.9 0-1.1L12 13.7z" fill="currentColor" opacity="0.4" />
      <path d="M12 9.4L3.1 13.7c-.5.2-.5.9 0 1.1l8 3.9c.6.3 1.2.3 1.8 0l8-3.9c.5-.2.5-.9 0-1.1L12 9.4z" fill="currentColor" opacity="0.7" />
      <path d="M12.9 2.3c-.6-.3-1.2-.3-1.8 0l-8 4c-.6.3-.6 1.1 0 1.4l8 4c.6.3 1.2.3 1.8 0l8-4c.6-.3.6-1.1 0-1.4l-8-4z" fill="currentColor" />
    </>
  ),
  bot: () => (
    <>
      <rect x="11" y="2.2" width="2" height="3.2" rx="1" fill="currentColor" />
      <circle cx="12" cy="2.6" r="1.4" fill="currentColor" />
      <rect x="1.8" y="10.8" width="2.4" height="5" rx="1.2" fill="currentColor" opacity="0.65" />
      <rect x="19.8" y="10.8" width="2.4" height="5" rx="1.2" fill="currentColor" opacity="0.65" />
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M8.2 5.4h7.6c2.6 0 4.7 2.1 4.7 4.7v5.7c0 2.6-2.1 4.7-4.7 4.7H8.2c-2.6 0-4.7-2.1-4.7-4.7v-5.7c0-2.6 2.1-4.7 4.7-4.7zM9 14.1a1.75 1.75 0 100-3.5 1.75 1.75 0 000 3.5zm6 0a1.75 1.75 0 100-3.5 1.75 1.75 0 000 3.5zm-5.2 3.3h4.4a1 1 0 100-2H9.8a1 1 0 100 2z"
        fill="currentColor"
      />
    </>
  ),
  terminal: () => (
    <>
      <rect x="2.2" y="3.5" width="19.6" height="17" rx="4" fill="currentColor" opacity="0.34" />
      <path d="M6.3 8.8l3.6 3.2-3.6 3.2" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="12" y="14.2" width="5.8" height="2.4" rx="1.2" fill="currentColor" />
    </>
  ),
  sparkles: () => (
    <>
      <path d="M10.8 2.8c.3-.8 1.4-.8 1.7 0l1.6 4.4c.3.7.8 1.2 1.5 1.5l4.4 1.6c.8.3.8 1.4 0 1.7l-4.4 1.6c-.7.3-1.2.8-1.5 1.5l-1.6 4.4c-.3.8-1.4.8-1.7 0l-1.6-4.4c-.3-.7-.8-1.2-1.5-1.5l-4.4-1.6c-.8-.3-.8-1.4 0-1.7l4.4-1.6c.7-.3 1.2-.8 1.5-1.5l1.6-4.4z" fill="currentColor" />
      <path d="M19.5 2.3l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7.7-1.8z" fill="currentColor" opacity="0.72" />
      <circle cx="5.2" cy="18.8" r="1.7" fill="currentColor" opacity="0.6" />
    </>
  ),
  workflows: () => (
    <>
      <path d="M7.5 6.8h4.2c1.4 0 2.5 1.1 2.5 2.5v5.4c0 1.4 1.1 2.5 2.5 2.5h1.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" opacity="0.58" />
      <path d="M7.5 17.2h4.2" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" opacity="0.58" />
      <rect x="2.2" y="3.5" width="6.5" height="6.5" rx="2" fill="currentColor" />
      <rect x="2.2" y="14" width="6.5" height="6.5" rx="2" fill="currentColor" opacity="0.82" />
      <rect x="15.3" y="14" width="6.5" height="6.5" rx="2" fill="currentColor" />
    </>
  ),
  grad_cap: () => (
    <>
      <path d="M6.2 11.9v4.1c0 1.7 2.6 3.1 5.8 3.1s5.8-1.4 5.8-3.1v-4.1l-5.8 2.9-5.8-2.9z" fill="currentColor" opacity="0.65" />
      <path d="M12.6 4.2c-.4-.2-.8-.2-1.2 0L2.5 8.5c-.7.3-.7 1.3 0 1.6l8.9 4.3c.4.2.8.2 1.2 0l8.9-4.3c.7-.3.7-1.3 0-1.6l-8.9-4.3z" fill="currentColor" />
      <rect x="19.6" y="10.2" width="2" height="5.8" rx="1" fill="currentColor" opacity="0.85" />
      <circle cx="20.6" cy="16.8" r="1.35" fill="currentColor" />
    </>
  ),
  code_xml: () => (
    <>
      <rect x="2.2" y="3.6" width="19.6" height="16.8" rx="4" fill="currentColor" opacity="0.28" />
      <path d="M8.6 8.4L4.7 12l3.9 3.6M15.4 8.4l3.9 3.6-3.9 3.6" stroke="currentColor" strokeWidth="2.45" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M13.2 7.2l-2.4 9.6" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" opacity="0.8" />
    </>
  ),
  trophy: () => (
    <>
      <path d="M6.5 6H4.6c-1 0-1.7.8-1.6 1.8.3 2.7 1.9 4.6 4.5 4.8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.72" />
      <path d="M17.5 6h1.9c1 0 1.7.8 1.6 1.8-.3 2.7-1.9 4.6-4.5 4.8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.72" />
      <path d="M6.2 4.2c0-.7.6-1.2 1.2-1.2h9.2c.7 0 1.2.5 1.2 1.2v4.6c0 3.2-2.6 5.8-5.8 5.8s-5.8-2.6-5.8-5.8V4.2z" fill="currentColor" />
      <rect x="10.4" y="13.8" width="3.2" height="4.2" rx="1" fill="currentColor" opacity="0.82" />
      <rect x="7.4" y="17.8" width="9.2" height="3" rx="1.5" fill="currentColor" />
    </>
  ),
  folder_open: () => (
    <>
      <path d="M3 6.2c0-1.4 1.1-2.5 2.5-2.5h3.8c.8 0 1.5.4 2 1l.9 1.2c.3.4.8.6 1.3.6h5c1.4 0 2.5 1.1 2.5 2.5v2.2H3V6.2z" fill="currentColor" opacity="0.58" />
      <path d="M2.4 11.4c0-1 .8-1.8 1.8-1.8h15.6c1.2 0 2 1.1 1.7 2.2l-1.6 6.4c-.3 1.2-1.4 2.1-2.7 2.1H5.3c-1.4 0-2.6-1.1-2.8-2.5l-.1-6.4z" fill="currentColor" />
    </>
  ),
  users: () => (
    <>
      <circle cx="16.4" cy="8.2" r="3" fill="currentColor" opacity="0.58" />
      <path d="M15.2 19.8h5.3c.9 0 1.5-.8 1.3-1.6-.6-2.3-2.5-3.9-4.8-3.9-1 0-2 .3-2.8.8.8 1.1 1.2 2.4 1.2 3.8 0 .3-.1.6-.2.9z" fill="currentColor" opacity="0.58" />
      <circle cx="9.2" cy="7.6" r="3.8" fill="currentColor" />
      <path d="M2.5 18.8c0-3.2 3-5.6 6.7-5.6s6.7 2.4 6.7 5.6c0 1-.8 1.7-1.7 1.7H4.2c-1 0-1.7-.7-1.7-1.7z" fill="currentColor" />
    </>
  ),
  sliders: () => (
    <>
      <rect x="2.8" y="6.3" width="18.4" height="3" rx="1.5" fill="currentColor" opacity="0.45" />
      <circle cx="8.2" cy="7.8" r="3.4" fill="currentColor" />
      <rect x="2.8" y="14.7" width="18.4" height="3" rx="1.5" fill="currentColor" opacity="0.45" />
      <circle cx="15.8" cy="16.2" r="3.4" fill="currentColor" />
    </>
  ),
  clipboard: () => (
    <>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M7.2 4.5h9.6c1.5 0 2.7 1.2 2.7 2.7v11.6c0 1.5-1.2 2.7-2.7 2.7H7.2c-1.5 0-2.7-1.2-2.7-2.7V7.2c0-1.5 1.2-2.7 2.7-2.7zm1.5 7a1.1 1.1 0 100 2.2h6.6a1.1 1.1 0 100-2.2H8.7zm0 4.2a1.1 1.1 0 100 2.2h4.4a1.1 1.1 0 100-2.2H8.7z"
        fill="currentColor"
      />
      <rect x="8.6" y="2.2" width="6.8" height="4" rx="1.4" fill="currentColor" opacity="0.72" />
    </>
  ),
  mic: () => (
    <>
      <rect x="8.4" y="2.2" width="7.2" height="12.2" rx="3.6" fill="currentColor" />
      <path d="M5.4 11.4a6.6 6.6 0 0013.2 0" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" opacity="0.78" />
      <rect x="10.9" y="17.8" width="2.2" height="3.2" rx="1" fill="currentColor" opacity="0.82" />
      <rect x="7.8" y="19.6" width="8.4" height="2.2" rx="1.1" fill="currentColor" />
    </>
  ),
  award: () => (
    <>
      <path d="M7.8 13.6L6.1 21l4.9-2.2L12 19.3l1-.5 4.9 2.2-1.7-7.4" fill="currentColor" opacity="0.58" />
      <circle cx="12" cy="9.4" r="6.4" fill="currentColor" />
      <circle cx="12" cy="9.4" r="2.7" fill="currentColor" opacity="0.32" />
    </>
  ),
  grid: () => (
    <>
      <rect x="3" y="3" width="8" height="8" rx="2.4" fill="currentColor" />
      <rect x="13" y="3" width="8" height="8" rx="2.4" fill="currentColor" opacity="0.65" />
      <rect x="3" y="13" width="8" height="8" rx="2.4" fill="currentColor" opacity="0.65" />
      <rect x="13" y="13" width="8" height="8" rx="2.4" fill="currentColor" />
    </>
  ),
  puzzle: () => (
    <path
      d="M5 6.4c0-.8.6-1.4 1.4-1.4h2.8a2.6 2.6 0 015.2 0h2.8c.8 0 1.4.6 1.4 1.4v2.8a2.6 2.6 0 010 5.2v2.8c0 .8-.6 1.4-1.4 1.4h-3a1.9 1.9 0 00-3.6 0H6.4c-.8 0-1.4-.6-1.4-1.4v-3a1.9 1.9 0 000-3.6V6.4z"
      fill="currentColor"
    />
  ),
  star: () => (
    <>
      <path d="M12 2.4l2.7 5.5c.2.4.6.7 1 .8l6 .9c.9.1 1.3 1.2.6 1.9l-4.4 4.2c-.3.3-.5.8-.4 1.2l1 6c.2.9-.8 1.6-1.6 1.2L12.5 21a1.1 1.1 0 00-1 0l-5.4 2.9c-.8.4-1.8-.3-1.6-1.2l1-6c.1-.4-.1-.9-.4-1.2L.7 11.5c-.7-.7-.3-1.8.6-1.9l6-.9c.4-.1.8-.4 1-.8L11 2.4c.4-.8 1.6-.8 2 0z" fill="currentColor" />
    </>
  ),
  kanban: () => (
    <>
      <rect x="2.8" y="3.2" width="5.2" height="14.2" rx="2" fill="currentColor" />
      <rect x="9.4" y="3.2" width="5.2" height="9.4" rx="2" fill="currentColor" opacity="0.62" />
      <rect x="16" y="3.2" width="5.2" height="17.6" rx="2" fill="currentColor" opacity="0.88" />
    </>
  ),
  git_branch: () => (
    <>
      <path d="M7.2 6.8v10.4M7.2 14.5c0-3.2 2.8-5.2 6.5-5.2 1.8 0 3.1-.9 3.1-2.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" opacity="0.62" />
      <circle cx="7.2" cy="5.8" r="2.9" fill="currentColor" />
      <circle cx="7.2" cy="18.2" r="2.9" fill="currentColor" />
      <circle cx="16.8" cy="5.8" r="2.9" fill="currentColor" />
    </>
  ),
  palette: () => (
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M12 2.8C6.6 2.8 2.4 6.9 2.4 12s4.2 9.2 9.4 9.2c1.4 0 2.5-1 2.5-2.3 0-.6-.2-1.1-.6-1.5-.4-.4-.6-.9-.6-1.4 0-1.1.9-2 2-2h2.2c2.5 0 4.3-1.9 4.3-4.2C21.6 6 17.3 2.8 12 2.8zM7.4 12.2a1.5 1.5 0 110-3 1.5 1.5 0 010 3zm2.6-4a1.5 1.5 0 110-3 1.5 1.5 0 010 3zm5 0a1.5 1.5 0 110-3 1.5 1.5 0 010 3z"
      fill="currentColor"
    />
  ),
  file_text: () => (
    <>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M6.4 2.6h7.5l5.4 5.4v11.1c0 1.3-1.1 2.3-2.4 2.3H6.4C5.1 21.4 4 20.4 4 19.1V4.9c0-1.3 1.1-2.3 2.4-2.3zM8 12.4a1 1 0 100 2h8a1 1 0 100-2H8zm0 4a1 1 0 100 2h5.2a1 1 0 100-2H8z"
        fill="currentColor"
      />
      <path d="M13.9 2.6v3.7c0 1 .8 1.7 1.7 1.7h3.7l-5.4-5.4z" fill="currentColor" opacity="0.52" />
    </>
  ),
  table: () => (
    <>
      <rect x="2.5" y="3.2" width="19" height="5" rx="1.8" fill="currentColor" />
      <rect x="2.5" y="9.8" width="8.7" height="4.8" rx="1.4" fill="currentColor" opacity="0.62" />
      <rect x="12.8" y="9.8" width="8.7" height="4.8" rx="1.4" fill="currentColor" opacity="0.82" />
      <rect x="2.5" y="16" width="8.7" height="4.8" rx="1.4" fill="currentColor" opacity="0.82" />
      <rect x="12.8" y="16" width="8.7" height="4.8" rx="1.4" fill="currentColor" opacity="0.54" />
    </>
  ),
  server: () => (
    <>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M4.8 3h14.4C20.7 3 22 4.3 22 5.8v3.4c0 1.5-1.3 2.8-2.8 2.8H4.8C3.3 12 2 10.7 2 9.2V5.8C2 4.3 3.3 3 4.8 3zm2.3 5.8a1.3 1.3 0 100-2.6 1.3 1.3 0 000 2.6z"
        fill="currentColor"
      />
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M4.8 13.2h14.4c1.5 0 2.8 1.3 2.8 2.8v2.6c0 1.5-1.3 2.8-2.8 2.8H4.8c-1.5 0-2.8-1.3-2.8-2.8V16c0-1.5 1.3-2.8 2.8-2.8zm2.3 5.4a1.3 1.3 0 100-2.6 1.3 1.3 0 000 2.6z"
        fill="currentColor"
        opacity="0.7"
      />
    </>
  ),
  activity: () => (
    <>
      <rect x="2.2" y="3.5" width="19.6" height="17" rx="4" fill="currentColor" opacity="0.32" />
      <path d="M4.8 12.2h3.1l2.2-5.4 3.5 10.4 2.3-5h3.3" stroke="currentColor" strokeWidth="2.45" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  rocket: () => (
    <>
      <path d="M6.4 13.5l-2.6 2.8c-.4.4-.1 1.1.5 1.1h2.4l.7-3.9zM10.5 17.6l-2.8 2.6c-.4.4.3 1.1.8.8l2.8-2.6-.8-.8z" fill="currentColor" opacity="0.62" />
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M19.8 3.2c-4.7-.3-9.3 1.7-12 5.4L5.6 11.9l6.5 6.5 3.3-2.2c3.7-2.7 5.7-7.3 5.4-12 0-.5-.5-1-1-1zm-4.5 7.4a1.9 1.9 0 110-3.8 1.9 1.9 0 010 3.8z"
        fill="currentColor"
      />
      <path d="M5.2 15.8c-1.4.4-2.4 1.6-2.8 3.8 2.2-.4 3.4-1.4 3.8-2.8l-1-1z" fill="currentColor" opacity="0.88" />
    </>
  ),
  shield_check: () => (
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M12.6 2.3a1.3 1.3 0 00-1.2 0L4.8 5.2c-.8.4-1.3 1.2-1.3 2v4.6c0 5.1 3.4 8.6 8 10.2.3.1.7.1 1 0 4.6-1.6 8-5.1 8-10.2V7.2c0-.8-.5-1.6-1.3-2l-6.6-2.9zm3.6 7.4a1.2 1.2 0 10-1.7-1.7L11 11.5l-1.5-1.5a1.2 1.2 0 00-1.7 1.7l2.3 2.3c.5.5 1.2.5 1.7 0l4.4-4.3z"
      fill="currentColor"
    />
  ),
  inbox: () => (
    <>
      <path d="M5.5 4.2h13c1 0 1.8.6 2.2 1.5l1.6 4.8H16l-1.8 2.8H9.8L8 10.5H1.7l1.6-4.8c.4-.9 1.2-1.5 2.2-1.5z" fill="currentColor" opacity="0.58" />
      <path d="M1.7 10.5H8l1.8 2.8h4.4l1.8-2.8h6.3v7.3c0 1.5-1.2 2.7-2.7 2.7H4.4c-1.5 0-2.7-1.2-2.7-2.7v-7.3z" fill="currentColor" />
    </>
  ),
  search: () => (
    <>
      <circle cx="10.5" cy="10.5" r="7" fill="currentColor" opacity="0.5" />
      <circle cx="10.5" cy="10.5" r="4.4" fill="currentColor" />
      <path d="M15.8 15.8l4.7 4.7" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
    </>
  ),
  alert: () => (
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M10.2 3.8c.8-1.4 2.8-1.4 3.6 0l7.5 13.1c.8 1.4-.2 3.1-1.8 3.1H4.5c-1.6 0-2.6-1.7-1.8-3.1l7.5-13.1zM12 8.4c-.7 0-1.2.5-1.2 1.2v3.8a1.2 1.2 0 102.4 0V9.6c0-.7-.5-1.2-1.2-1.2zm0 9a1.4 1.4 0 100-2.8 1.4 1.4 0 000 2.8z"
      fill="currentColor"
    />
  ),
  check_circle: () => (
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M12 2.4a9.6 9.6 0 100 19.2 9.6 9.6 0 000-19.2zm4.8 7.5a1.2 1.2 0 10-1.7-1.7L10.8 12.5l-1.9-1.9a1.2 1.2 0 00-1.7 1.7l2.7 2.7c.5.5 1.2.5 1.7 0l5.2-5.1z"
      fill="currentColor"
    />
  ),
  hand: () => (
    <path
      d="M18 11.4v3.4c0 3.7-2.9 6.6-6.6 6.6s-6.3-2.2-7.4-5.4L2.8 12c-.3-.8.2-1.6 1-1.7.7-.1 1.4.3 1.7 1l.9 2.2V5.3a1.3 1.3 0 112.6 0v4.8V3.6a1.3 1.3 0 112.6 0v6.5V4.4a1.3 1.3 0 112.6 0v6V6.8a1.3 1.3 0 112.6 0v4.6z"
      fill="currentColor"
    />
  ),
  flame: () => (
    <>
      <path d="M12.4 2.2c.6 3.5-1.1 5.6-2.8 7.4-.9-1.4-1.3-2.9-1.1-4.3-2.8 2.2-4.7 5.5-4.7 9 0 4.2 3.5 7.5 8 7.5s8-3.3 8-7.5c0-5-3.3-9.3-7.4-12.1z" fill="currentColor" />
      <path d="M12 12.2c1.8 1.5 3.1 3.3 3.1 5.2 0 1.9-1.4 3.4-3.1 3.4s-3.1-1.5-3.1-3.4c0-1.9 1.3-3.7 3.1-5.2z" fill="currentColor" opacity="0.4" />
    </>
  ),
  user_check: () => (
    <>
      <circle cx="9.6" cy="7.8" r="4" fill="currentColor" />
      <path d="M2.6 19.2c0-3.2 3.1-5.7 7-5.7 1.6 0 3.1.4 4.3 1.1a4.7 4.7 0 00-.7 2.5c0 1.1.4 2.1 1 2.9H4.2c-.9 0-1.6-.3-1.6-.8z" fill="currentColor" />
      <path d="M16.2 15.8l1.6 1.6 3.4-3.4" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" opacity="0.92" />
    </>
  ),
  badge_check: () => (
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M12 2.2l2.3 1.8 2.9-.3 1.1 2.7 2.7 1.1-.3 2.9L22.5 12l-1.8 2.3.3 2.9-2.7 1.1-1.1 2.7-2.9-.3L12 22.5l-2.3-1.8-2.9.3-1.1-2.7-2.7-1.1.3-2.9L1.5 12l1.8-2.3-.3-2.9 2.7-1.1 1.1-2.7 2.9.3L12 2.2zm4.2 7.8a1.15 1.15 0 10-1.6-1.6l-3.6 3.6-1.6-1.6a1.15 1.15 0 10-1.6 1.6l2.4 2.4c.4.4 1.2.4 1.6 0l4.4-4.4z"
      fill="currentColor"
    />
  ),
  trending: () => (
    <>
      <rect x="2.8" y="13.8" width="4.8" height="7" rx="1.6" fill="currentColor" opacity="0.5" />
      <rect x="9.6" y="9.4" width="4.8" height="11.4" rx="1.6" fill="currentColor" opacity="0.76" />
      <rect x="16.4" y="3.8" width="4.8" height="17" rx="1.6" fill="currentColor" />
    </>
  ),
  bell: () => (
    <>
      <path d="M12 2.2c.9 0 1.6.6 1.7 1.4 3.1.8 5.3 3.6 5.3 6.9v4l1.5 1.9c.4.5 0 1.3-.7 1.3H4.2c-.7 0-1.1-.8-.7-1.3L5 14.5v-4c0-3.3 2.2-6.1 5.3-6.9.1-.8.8-1.4 1.7-1.4z" fill="currentColor" />
      <path d="M9.6 19.2a2.4 2.4 0 004.8 0H9.6z" fill="currentColor" opacity="0.72" />
    </>
  ),
  chat: () => (
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M5.4 3.4h13.2c1.7 0 3 1.3 3 3v8.4c0 1.7-1.3 3-3 3h-6.4l-4.6 3.1c-.7.5-1.6 0-1.6-.9v-2.2H5.4c-1.7 0-3-1.3-3-3V6.4c0-1.7 1.3-3 3-3zm3 8.4a1.3 1.3 0 100-2.6 1.3 1.3 0 000 2.6zm3.6 0a1.3 1.3 0 100-2.6 1.3 1.3 0 000 2.6zm3.6 0a1.3 1.3 0 100-2.6 1.3 1.3 0 000 2.6z"
      fill="currentColor"
    />
  ),
};

const APP_ICON_SPECS: Record<AppIconName, IconTileSpec> = {
  // Core Navigation
  home: { glyph: GLYPHS.house, gradient: "linear-gradient(155deg, #6366F1 0%, #4338CA 100%)", glow: "rgba(79,70,229,0.3)" },
  dashboard: { glyph: GLYPHS.house, gradient: "linear-gradient(155deg, #6366F1 0%, #4338CA 100%)", glow: "rgba(79,70,229,0.3)" },
  roadmap: { glyph: GLYPHS.map, gradient: "linear-gradient(155deg, #6366F1 0%, #4F46E5 100%)", glow: "rgba(79,70,229,0.3)" },
  visual_hub: { glyph: GLYPHS.layers, gradient: "linear-gradient(155deg, #0EA5E9 0%, #0369A1 100%)", glow: "rgba(2,132,199,0.3)" },
  ai_academy: { glyph: GLYPHS.bot, gradient: "linear-gradient(155deg, #8B5CF6 0%, #6D28D9 100%)", glow: "rgba(124,58,237,0.3)" },
  playground: { glyph: GLYPHS.terminal, gradient: "linear-gradient(155deg, #14B8A6 0%, #0F766E 100%)", glow: "rgba(15,118,110,0.3)" },
  ai_studio: { glyph: GLYPHS.sparkles, gradient: "linear-gradient(155deg, #7C3AED 0%, #5B21B6 100%)", glow: "rgba(109,40,217,0.32)" },
  workflows: { glyph: GLYPHS.workflows, gradient: "linear-gradient(155deg, #A855F7 0%, #7E22CE 100%)", glow: "rgba(147,51,234,0.3)" },
  agent_guide: { glyph: GLYPHS.grad_cap, gradient: "linear-gradient(155deg, #3B82F6 0%, #1D4ED8 100%)", glow: "rgba(37,99,235,0.3)" },
  my_work: { glyph: GLYPHS.code_xml, gradient: "linear-gradient(155deg, #10B981 0%, #047857 100%)", glow: "rgba(5,150,105,0.3)" },
  coding_arena: { glyph: GLYPHS.trophy, gradient: "linear-gradient(155deg, #F59E0B 0%, #B45309 100%)", glow: "rgba(217,119,6,0.3)" },
  projects: { glyph: GLYPHS.folder_open, gradient: "linear-gradient(155deg, #F97316 0%, #C2410C 100%)", glow: "rgba(234,88,12,0.3)" },
  team: { glyph: GLYPHS.users, gradient: "linear-gradient(155deg, #38BDF8 0%, #0284C7 100%)", glow: "rgba(14,165,233,0.3)" },
  work_tools: { glyph: GLYPHS.sliders, gradient: "linear-gradient(155deg, #334155 0%, #0F172A 100%)", glow: "rgba(30,41,59,0.3)" },
  qualifier: { glyph: GLYPHS.clipboard, gradient: "linear-gradient(155deg, #14B8A6 0%, #0F766E 100%)", glow: "rgba(13,148,136,0.3)" },
  interviews: { glyph: GLYPHS.mic, gradient: "linear-gradient(155deg, #F43F5E 0%, #BE123C 100%)", glow: "rgba(225,29,72,0.3)" },
  portfolio: { glyph: GLYPHS.award, gradient: "linear-gradient(155deg, #6366F1 0%, #3730A3 100%)", glow: "rgba(67,56,202,0.3)" },

  // Home Category Tabs
  cat_all: { glyph: GLYPHS.grid, gradient: "linear-gradient(155deg, #334155 0%, #0F172A 100%)" },
  cat_learn: { glyph: GLYPHS.layers, gradient: "linear-gradient(155deg, #0EA5E9 0%, #0369A1 100%)" },
  cat_ai_suite: { glyph: GLYPHS.sparkles, gradient: "linear-gradient(155deg, #8B5CF6 0%, #6D28D9 100%)" },
  cat_practice: { glyph: GLYPHS.puzzle, gradient: "linear-gradient(155deg, #10B981 0%, #047857 100%)" },
  cat_hired: { glyph: GLYPHS.star, gradient: "linear-gradient(155deg, #F59E0B 0%, #B45309 100%)" },

  // 7 Work Tools
  sprint_board: { glyph: GLYPHS.kanban, gradient: "linear-gradient(155deg, #3B82F6 0%, #1D4ED8 100%)", glow: "rgba(37,99,235,0.28)" },
  pr_gate: { glyph: GLYPHS.git_branch, gradient: "linear-gradient(155deg, #EF4444 0%, #B91C1C 100%)", glow: "rgba(220,38,38,0.28)" },
  ui_spec: { glyph: GLYPHS.palette, gradient: "linear-gradient(155deg, #A855F7 0%, #7E22CE 100%)", glow: "rgba(147,51,234,0.28)" },
  copy_studio: { glyph: GLYPHS.file_text, gradient: "linear-gradient(155deg, #0EA5E9 0%, #0369A1 100%)", glow: "rgba(2,132,199,0.28)" },
  db_studio: { glyph: GLYPHS.table, gradient: "linear-gradient(155deg, #14B8A6 0%, #0F766E 100%)", glow: "rgba(15,118,110,0.28)" },
  api_sandbox: { glyph: GLYPHS.server, gradient: "linear-gradient(155deg, #F97316 0%, #C2410C 100%)", glow: "rgba(234,88,12,0.28)" },
  bug_monitor: { glyph: GLYPHS.activity, gradient: "linear-gradient(155deg, #F43F5E 0%, #BE123C 100%)", glow: "rgba(225,29,72,0.28)" },

  // Status & Empty States
  deploy: { glyph: GLYPHS.rocket, gradient: "linear-gradient(155deg, #6366F1 0%, #4338CA 100%)" },
  security: { glyph: GLYPHS.shield_check, gradient: "linear-gradient(155deg, #10B981 0%, #047857 100%)" },
  empty_inbox: { glyph: GLYPHS.inbox, gradient: "linear-gradient(155deg, #6366F1 0%, #4338CA 100%)" },
  no_results: { glyph: GLYPHS.search, gradient: "linear-gradient(155deg, #64748B 0%, #334155 100%)" },
  error_404: { glyph: GLYPHS.alert, gradient: "linear-gradient(155deg, #F97316 0%, #C2410C 100%)" },
  email_verified: { glyph: GLYPHS.check_circle, gradient: "linear-gradient(155deg, #10B981 0%, #047857 100%)" },
  welcome_wave: { glyph: GLYPHS.hand, gradient: "linear-gradient(155deg, #FDE047 0%, #EAB308 100%)", fg: "text-[#16182E]" },
  learning_streak: { glyph: GLYPHS.flame, gradient: "linear-gradient(155deg, #F97316 0%, #C2410C 100%)" },
  quiz_answer: { glyph: GLYPHS.check_circle, gradient: "linear-gradient(155deg, #0EA5E9 0%, #0369A1 100%)" },
  candidate_match: { glyph: GLYPHS.user_check, gradient: "linear-gradient(155deg, #14B8A6 0%, #0F766E 100%)" },
  badge_unlocked: { glyph: GLYPHS.badge_check, gradient: "linear-gradient(155deg, #F59E0B 0%, #B45309 100%)" },
  step_progress: { glyph: GLYPHS.trending, gradient: "linear-gradient(155deg, #3B82F6 0%, #1D4ED8 100%)" },
  bell_ring: { glyph: GLYPHS.bell, gradient: "linear-gradient(155deg, #8B5CF6 0%, #6D28D9 100%)" },
  ai_chat: { glyph: GLYPHS.chat, gradient: "linear-gradient(155deg, #7C3AED 0%, #5B21B6 100%)" },
};

export interface AppIconTileProps {
  name: AppIconName;
  /** Square tile size in CSS pixels. Defaults to 24px (clean match for pills & sidebar). */
  size?: number;
  label?: string;
  decorative?: boolean;
  className?: string;
}

/**
 * Unified RoleLoop app-icon badge: bold solid-filled, two-tone 24×24 SVG glyphs
 * inside glossy two-stop gradient squircles (matches LanguageIconBar weight).
 */
export function AppIconTile({
  name,
  size = 24,
  label,
  decorative = true,
  className = "",
}: AppIconTileProps) {
  const spec = APP_ICON_SPECS[name] ?? APP_ICON_SPECS.visual_hub;
  const radius = Math.max(5, Math.round(size * 0.27));
  const glyphSize = Math.max(12, Math.round(size * 0.6));
  const shadow =
    size >= 34 && spec.glow
      ? `inset 0 1px 0 rgba(255,255,255,0.34), inset 0 -1.5px 0 rgba(0,0,0,0.16), 0 6px 14px -5px ${spec.glow}`
      : `inset 0 1px 0 rgba(255,255,255,0.3), inset 0 -1px 0 rgba(0,0,0,0.14)`;

  return (
    <span
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : label ?? name.replace(/_/g, " ")}
      aria-hidden={decorative ? "true" : undefined}
      style={{
        width: size,
        height: size,
        borderRadius: `${radius}px`,
        backgroundImage: spec.gradient,
        boxShadow: shadow,
      }}
      className={`inline-flex shrink-0 items-center justify-center select-none ${spec.fg ?? "text-white"} ${className}`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        style={{ width: glyphSize, height: glyphSize }}
        aria-hidden="true"
      >
        {spec.glyph()}
      </svg>
    </span>
  );
}
