export interface WeeklyMilestoneItem {
  id: string;
  label: string;
  current: number;
  target: number;
  done: boolean;
  href: string;
}

export interface WeeklyMilestoneResult {
  items: WeeklyMilestoneItem[];
  completedCount: number;
  totalCount: number;
  completionPct: number;
}

/**
 * Pure, honest weekly builder milestones auto-checked strictly from real completed counts.
 * Zero fake promises or vanity streaks.
 */
export function computeWeeklyRoleMilestones(input: {
  masteredLessonsCount: number;
  bugDrillsSolvedCount: number;
  completedSprintDaysCount: number;
  codingOrQuizCount: number;
}): WeeklyMilestoneResult {
  const safe = (n: number) =>
    typeof n === "number" && Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;

  const lessons = safe(input.masteredLessonsCount);
  const bugs = safe(input.bugDrillsSolvedCount);
  const sprints = safe(input.completedSprintDaysCount);
  const assessments = safe(input.codingOrQuizCount);

  const items: WeeklyMilestoneItem[] = [
    {
      id: "lessons",
      label: "Master 3 Visual Lessons",
      current: Math.min(3, lessons),
      target: 3,
      done: lessons >= 3,
      href: "/learn",
    },
    {
      id: "bug_drill",
      label: "Resolve 1 Production Bug Drill",
      current: Math.min(1, bugs),
      target: 1,
      done: bugs >= 1,
      href: "/playground?lab=bug_drills",
    },
    {
      id: "sprint_day",
      label: "Complete 1 Real Sprint Day",
      current: Math.min(1, sprints),
      target: 1,
      done: sprints >= 1,
      href: "/workspace",
    },
    {
      id: "assessment",
      label: "Pass 1 Coding Problem or Quiz",
      current: Math.min(1, assessments),
      target: 1,
      done: assessments >= 1,
      href: "/challenges",
    },
  ];

  const completedCount = items.filter((i) => i.done).length;
  return {
    items,
    completedCount,
    totalCount: items.length,
    completionPct: Math.round((completedCount / items.length) * 100),
  };
}
