"use client";

import React from "react";
import type { RoleId } from "../../domain/types";

export type IsoIconName =
  // Sidebar & Navigation
  | "visual_hub"
  | "ai_academy"
  | "playground"
  | "coding_arena"
  | "projects"
  | "team"
  | "my_work"
  | "work_tools"
  | "workflows"
  | "agent_guide"
  | "qualifier"
  | "interviews"
  | "portfolio"
  // 7 Work Tools
  | "api_sandbox"
  | "db_studio"
  | "pr_gate"
  | "sprint_board"
  | "ui_spec"
  | "copy_studio"
  | "bug_monitor"
  // Workflows Tabs
  | "wf_editor"
  | "wf_runs"
  | "wf_evals"
  | "wf_live"
  // Qualifier Tabs
  | "qual_all"
  | "qual_aptitude"
  | "qual_technical"
  | "qual_weak"
  | "qual_shortcuts"
  // 14 Engineering Roles
  | "role_ba"
  | "role_po"
  | "role_scrum"
  | "role_uiux"
  | "role_arch"
  | "role_data"
  | "role_backend"
  | "role_frontend"
  | "role_security"
  | "role_manual_qa"
  | "role_auto_qa"
  | "role_test_lead"
  | "role_devops"
  | "role_sre";

const ROLE_TO_ISO_ICON: Record<RoleId, IsoIconName> = {
  ba: "role_ba",
  po: "role_po",
  scrum_master: "role_scrum",
  ui_ux: "role_uiux",
  designer: "role_arch",
  data_eng: "role_data",
  backend: "role_backend",
  frontend: "role_frontend",
  security: "role_security",
  manual_qa: "role_manual_qa",
  auto_qa: "role_auto_qa",
  test_lead: "role_test_lead",
  devops: "role_devops",
  prod_ops: "role_sre",
};

export function getRoleIsoIconName(roleId: RoleId): IsoIconName {
  return ROLE_TO_ISO_ICON[roleId] ?? "role_backend";
}

const INK = "#141628";

/**
 * Crisp cel-shaded 3D isometric vector icon set with 1.35px rounded ink outlines
 * and semantic RoleLoop pastel fills. Sized cleanly via `size` with zero overflow.
 */
export function RoleLoopIsoIcon({
  name,
  size = 18,
  className = "",
}: {
  name: IsoIconName;
  size?: number;
  className?: string;
}) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    xmlns: "http://www.w3.org/2000/svg",
    "aria-hidden": true as const,
    className: `shrink-0 inline-block ${className}`,
  };

  switch (name) {
    case "visual_hub":
      return (
        <svg {...common}>
          <path d="M12 3L21 7.8L12 12.6L3 7.8L12 3Z" fill="#818CF8" stroke={INK} strokeWidth="1.35" strokeLinejoin="round" />
          <path d="M3 12L12 16.8L21 12" fill="#34D399" stroke={INK} strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M3 16.2L12 21L21 16.2" fill="#FDE047" stroke={INK} strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case "ai_academy":
      return (
        <svg {...common}>
          <rect x="4" y="7" width="16" height="12" rx="4" fill="#C4B5FD" stroke={INK} strokeWidth="1.35" />
          <path d="M12 3V7" stroke={INK} strokeWidth="1.35" strokeLinecap="round" />
          <circle cx="12" cy="3" r="1.5" fill="#FDE047" stroke={INK} strokeWidth="1.2" />
          <circle cx="9" cy="12.5" r="1.5" fill="#FFFFFF" stroke={INK} strokeWidth="1.2" />
          <circle cx="15" cy="12.5" r="1.5" fill="#FFFFFF" stroke={INK} strokeWidth="1.2" />
          <path d="M9.5 16H14.5" stroke={INK} strokeWidth="1.35" strokeLinecap="round" />
        </svg>
      );

    case "playground":
      return (
        <svg {...common}>
          <rect x="2.5" y="4" width="19" height="16" rx="3.5" fill="#38BDF8" stroke={INK} strokeWidth="1.35" />
          <rect x="4.5" y="7.5" width="15" height="10.5" rx="2" fill="#1E293B" stroke={INK} strokeWidth="1.2" />
          <path d="M7.5 11L10 13L7.5 15" stroke="#6EE7B7" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12 15H16" stroke="#FDE047" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );

    case "coding_arena":
      return (
        <svg {...common}>
          <path d="M7 4H17V10.5C17 13.3 14.8 15.5 12 15.5C9.2 15.5 7 13.3 7 10.5V4Z" fill="#FDE047" stroke={INK} strokeWidth="1.35" strokeLinejoin="round" />
          <path d="M7 6H4C4 9 5.2 10.5 7 10.5M17 6H20C20 9 18.8 10.5 17 10.5" stroke={INK} strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12 15.5V19M8.5 20H15.5" stroke={INK} strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );

    case "projects":
    case "role_po":
      return (
        <svg {...common}>
          <path d="M3 7C3 5.6 4.1 4.5 5.5 4.5H9.5L11.5 6.8H18.5C19.9 6.8 21 7.9 21 9.3V17.5C21 18.9 19.9 20 18.5 20H5.5C4.1 20 3 18.9 3 17.5V7Z" fill="#FDBA74" stroke={INK} strokeWidth="1.35" strokeLinejoin="round" />
          <rect x="6.5" y="10.5" width="4" height="6" rx="1" fill="#FFFFFF" stroke={INK} strokeWidth="1.15" />
          <rect x="13" y="10.5" width="4.5" height="4" rx="1" fill="#A5B4FC" stroke={INK} strokeWidth="1.15" />
        </svg>
      );

    case "team":
      return (
        <svg {...common}>
          <circle cx="9" cy="8.5" r="3" fill="#A5B4FC" stroke={INK} strokeWidth="1.35" />
          <circle cx="16.2" cy="9.5" r="2.5" fill="#6EE7B7" stroke={INK} strokeWidth="1.35" />
          <path d="M3.5 19C3.5 15.8 5.9 13.8 9 13.8C12.1 13.8 14.5 15.8 14.5 19H3.5Z" fill="#818CF8" stroke={INK} strokeWidth="1.35" strokeLinejoin="round" />
          <path d="M13.8 19H20.5C20.5 16.5 18.6 14.8 16.2 14.8C15.1 14.8 14.1 15.2 13.4 15.9" fill="#34D399" stroke={INK} strokeWidth="1.35" strokeLinejoin="round" />
        </svg>
      );

    case "my_work":
    case "role_frontend":
      return (
        <svg {...common}>
          <rect x="3" y="4" width="18" height="16" rx="3.5" fill="#93C5FD" stroke={INK} strokeWidth="1.35" />
          <path d="M9.5 9.5L6.8 12L9.5 14.5M14.5 9.5L17.2 12L14.5 14.5M12.8 8.8L11.2 15.2" stroke={INK} strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case "work_tools":
      return (
        <svg {...common}>
          <path d="M14.8 5.2A4.5 4.5 0 0 0 9.6 10.6L4.6 15.6A1.9 1.9 0 0 0 7.3 18.3L12.3 13.3A4.5 4.5 0 0 0 18.5 8.6L16 11.1L13.4 8.5L15.9 6A4.4 4.4 0 0 0 14.8 5.2Z" fill="#FCA5A5" stroke={INK} strokeWidth="1.35" strokeLinejoin="round" />
          <circle cx="6.2" cy="16.8" r="1" fill="#FFFFFF" />
        </svg>
      );

    case "workflows":
    case "wf_editor":
      return (
        <svg {...common}>
          <rect x="2.5" y="4" width="7" height="6" rx="2" fill="#A5B4FC" stroke={INK} strokeWidth="1.3" />
          <rect x="14.5" y="4" width="7" height="6" rx="2" fill="#FDE047" stroke={INK} strokeWidth="1.3" />
          <rect x="14.5" y="14" width="7" height="6" rx="2" fill="#6EE7B7" stroke={INK} strokeWidth="1.3" />
          <path d="M9.5 7H14.5M12 7V17H14.5" stroke={INK} strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case "agent_guide":
      return (
        <svg {...common}>
          <path d="M12 4L21 8.5L12 13L3 8.5L12 4Z" fill="#FDE047" stroke={INK} strokeWidth="1.35" strokeLinejoin="round" />
          <path d="M6.5 10.6V15.5C6.5 17.2 9 18.5 12 18.5C15 18.5 17.5 17.2 17.5 15.5V10.6" fill="#A5B4FC" stroke={INK} strokeWidth="1.35" strokeLinejoin="round" />
          <path d="M20 9.2V14.5" stroke={INK} strokeWidth="1.35" strokeLinecap="round" />
        </svg>
      );

    case "qualifier":
    case "qual_all":
      return (
        <svg {...common}>
          <rect x="4.5" y="4.5" width="15" height="16.5" rx="3" fill="#6EE7B7" stroke={INK} strokeWidth="1.35" />
          <rect x="8.5" y="2.5" width="7" height="3.5" rx="1.2" fill="#FDE047" stroke={INK} strokeWidth="1.3" />
          <path d="M8.5 12.2L11 14.7L15.8 9.8" stroke={INK} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case "interviews":
      return (
        <svg {...common}>
          <rect x="8.5" y="3" width="7" height="11" rx="3.5" fill="#F9A8D4" stroke={INK} strokeWidth="1.35" />
          <path d="M5.5 11.5C5.5 15 8.4 17.5 12 17.5C15.6 17.5 18.5 15 18.5 11.5M12 17.5V21M9 21H15" stroke={INK} strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );

    case "portfolio":
      return (
        <svg {...common}>
          <circle cx="12" cy="9.5" r="5.5" fill="#FDE047" stroke={INK} strokeWidth="1.35" />
          <path d="M9 14.2L7.5 21L12 18.6L16.5 21L15 14.2" fill="#818CF8" stroke={INK} strokeWidth="1.35" strokeLinejoin="round" />
          <path d="M9.8 9.5L11.4 11.1L14.4 8.1" stroke={INK} strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    // ---- 7 WORK TOOLS ----
    case "api_sandbox":
    case "role_backend":
      return (
        <svg {...common}>
          <path d="M12 2.8L20.5 7.2V16.8L12 21.2L3.5 16.8V7.2L12 2.8Z" fill="#818CF8" stroke={INK} strokeWidth="1.35" strokeLinejoin="round" />
          <path d="M12 2.8L20.5 7.2L12 11.6L3.5 7.2L12 2.8Z" fill="#C7D2FE" stroke={INK} strokeWidth="1.35" strokeLinejoin="round" />
          <path d="M12 11.6V21.2" stroke={INK} strokeWidth="1.35" />
          <circle cx="16.5" cy="14" r="1.4" fill="#6EE7B7" stroke={INK} strokeWidth="1" />
        </svg>
      );

    case "db_studio":
    case "role_data":
      return (
        <svg {...common}>
          <ellipse cx="12" cy="6.2" rx="7.5" ry="3" fill="#6EE7B7" stroke={INK} strokeWidth="1.35" />
          <path d="M4.5 6.2V17.8C4.5 19.5 7.9 20.8 12 20.8C16.1 20.8 19.5 19.5 19.5 17.8V6.2" fill="#34D399" stroke={INK} strokeWidth="1.35" />
          <path d="M4.5 12C4.5 13.7 7.9 15 12 15C16.1 15 19.5 13.7 19.5 12" stroke={INK} strokeWidth="1.3" />
        </svg>
      );

    case "pr_gate":
      return (
        <svg {...common}>
          <rect x="3" y="3" width="18" height="18" rx="4" fill="#E0E7FF" stroke={INK} strokeWidth="1.35" />
          <circle cx="8" cy="7.5" r="2" fill="#818CF8" stroke={INK} strokeWidth="1.25" />
          <circle cx="8" cy="16.5" r="2" fill="#6EE7B7" stroke={INK} strokeWidth="1.25" />
          <circle cx="16" cy="10.5" r="2" fill="#FDE047" stroke={INK} strokeWidth="1.25" />
          <path d="M8 9.5V14.5M10 7.5H13.5C15 7.5 16 8.3 16 8.5" stroke={INK} strokeWidth="1.35" strokeLinecap="round" />
        </svg>
      );

    case "sprint_board":
    case "role_scrum":
      return (
        <svg {...common}>
          <rect x="2.8" y="3.5" width="18.4" height="17" rx="3" fill="#DBEAFE" stroke={INK} strokeWidth="1.35" />
          <rect x="5.2" y="6.5" width="3.8" height="10.5" rx="1.2" fill="#818CF8" stroke={INK} strokeWidth="1.2" />
          <rect x="10.2" y="6.5" width="3.8" height="7" rx="1.2" fill="#FDE047" stroke={INK} strokeWidth="1.2" />
          <rect x="15.2" y="6.5" width="3.8" height="9" rx="1.2" fill="#34D399" stroke={INK} strokeWidth="1.2" />
        </svg>
      );

    case "ui_spec":
    case "role_uiux":
      return (
        <svg {...common}>
          <rect x="3" y="4" width="18" height="16" rx="3.5" fill="#FBCFE8" stroke={INK} strokeWidth="1.35" />
          <circle cx="9" cy="10" r="2.6" fill="#FDE047" stroke={INK} strokeWidth="1.25" />
          <rect x="13" y="7.5" width="5" height="5" rx="1.2" fill="#818CF8" stroke={INK} strokeWidth="1.25" />
          <path d="M6.5 16H17.5" stroke={INK} strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );

    case "copy_studio":
      return (
        <svg {...common}>
          <rect x="4" y="3" width="15" height="18" rx="3" fill="#FEF08A" stroke={INK} strokeWidth="1.35" />
          <path d="M8 8.5H15M8 12H15M8 15.5H12.5" stroke={INK} strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );

    case "bug_monitor":
    case "role_sre":
      return (
        <svg {...common}>
          <rect x="2.5" y="4" width="19" height="16" rx="3.5" fill="#FECDD3" stroke={INK} strokeWidth="1.35" />
          <path d="M5 12.5H8.2L10.3 8L13.5 16L15.8 11.5H19" stroke={INK} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    // ---- WORKFLOWS & QUALIFIER TABS ----
    case "wf_runs":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.5" fill="#BAE6FD" stroke={INK} strokeWidth="1.35" />
          <path d="M12 7.5V12L15 14" stroke={INK} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case "wf_evals":
      return (
        <svg {...common}>
          <path d="M9.5 3.5H14.5M10.5 3.5V9L5.5 18.2C4.9 19.3 5.7 20.5 6.9 20.5H17.1C18.3 20.5 19.1 19.3 18.5 18.2L13.5 9V3.5" fill="#C4B5FD" stroke={INK} strokeWidth="1.35" strokeLinejoin="round" />
          <path d="M8 15.5H16" stroke={INK} strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );

    case "wf_live":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.5" fill="#6EE7B7" stroke={INK} strokeWidth="1.35" />
          <ellipse cx="12" cy="12" rx="4" ry="8.5" stroke={INK} strokeWidth="1.2" />
          <path d="M3.8 12H20.2" stroke={INK} strokeWidth="1.2" />
        </svg>
      );

    case "qual_aptitude":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.5" fill="#FDE047" stroke={INK} strokeWidth="1.35" />
          <path d="M9 9.5C9 7.8 10.3 6.8 12 6.8C13.7 6.8 15 7.8 15 9.5C15 11.2 12 11.6 12 13.5" stroke={INK} strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="12" cy="16.8" r="1" fill={INK} />
        </svg>
      );

    case "qual_technical":
      return (
        <svg {...common}>
          <rect x="3" y="4" width="18" height="16" rx="3.5" fill="#A5B4FC" stroke={INK} strokeWidth="1.35" />
          <path d="M9 9.5L6.5 12L9 14.5M15 9.5L17.5 12L15 14.5M12.7 8.8L11.3 15.2" stroke={INK} strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case "qual_weak":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.5" fill="#FCA5A5" stroke={INK} strokeWidth="1.35" />
          <path d="M8.5 12A3.5 3.5 0 1 1 12 15.5M8.5 12H6.5M8.5 12V9.8" stroke={INK} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case "qual_shortcuts":
      return (
        <svg {...common}>
          <path d="M13 2.8L5.5 13.2H11.5L10.8 21.2L18.5 10.8H12.5L13 2.8Z" fill="#FDE047" stroke={INK} strokeWidth="1.35" strokeLinejoin="round" />
        </svg>
      );

    // ---- REMAINING SPECIFIC 14 ROLES ----
    case "role_ba":
      return (
        <svg {...common}>
          <rect x="3" y="4" width="18" height="16" rx="3" fill="#FEF08A" stroke={INK} strokeWidth="1.35" />
          <path d="M7 15.5V12M12 15.5V8.5M17 15.5V10.5" stroke={INK} strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );

    case "role_arch":
      return (
        <svg {...common}>
          <path d="M12 3L20.5 7.5L12 12L3.5 7.5L12 3Z" fill="#93C5FD" stroke={INK} strokeWidth="1.35" strokeLinejoin="round" />
          <path d="M3.5 7.5V16.5L12 21V12" fill="#818CF8" stroke={INK} strokeWidth="1.35" strokeLinejoin="round" />
          <path d="M20.5 7.5V16.5L12 21V12" fill="#C4B5FD" stroke={INK} strokeWidth="1.35" strokeLinejoin="round" />
        </svg>
      );

    case "role_security":
      return (
        <svg {...common}>
          <path d="M12 3L19.5 6V11.8C19.5 16.3 16.2 19.6 12 21C7.8 19.6 4.5 16.3 4.5 11.8V6L12 3Z" fill="#FCA5A5" stroke={INK} strokeWidth="1.35" strokeLinejoin="round" />
          <path d="M9.5 12L11.2 13.7L14.8 10.1" stroke={INK} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case "role_manual_qa":
      return (
        <svg {...common}>
          <circle cx="10.5" cy="10.5" r="6.5" fill="#BAE6FD" stroke={INK} strokeWidth="1.35" />
          <path d="M15.5 15.5L20.5 20.5" stroke={INK} strokeWidth="2" strokeLinecap="round" />
          <path d="M8.5 10.5L10 12L13 9" stroke={INK} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case "role_auto_qa":
      return (
        <svg {...common}>
          <rect x="3.5" y="6" width="17" height="13" rx="3.5" fill="#6EE7B7" stroke={INK} strokeWidth="1.35" />
          <path d="M12 3V6" stroke={INK} strokeWidth="1.35" strokeLinecap="round" />
          <path d="M8.5 12.5L11 15L15.8 10.2" stroke={INK} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case "role_test_lead":
      return (
        <svg {...common}>
          <rect x="4" y="4" width="16" height="16" rx="3.5" fill="#FDE68A" stroke={INK} strokeWidth="1.35" />
          <path d="M8 9.5H16M8 13H12.5M14.5 14.2L16.2 15.8L19.2 12.2" stroke={INK} strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case "role_devops":
      return (
        <svg {...common}>
          <path d="M6.5 17.5H17.8A3.7 3.7 0 0 0 18.2 10.2A5.5 5.5 0 0 0 7.7 8.5A4.2 4.2 0 0 0 6.5 17.5Z" fill="#7DD3FC" stroke={INK} strokeWidth="1.35" strokeLinejoin="round" />
          <path d="M12 11.5V15.5M10.2 13.7L12 15.5L13.8 13.7" stroke={INK} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    default:
      return (
        <svg {...common}>
          <rect x="4" y="4" width="16" height="16" rx="4" fill="#A5B4FC" stroke={INK} strokeWidth="1.35" />
        </svg>
      );
  }
}
