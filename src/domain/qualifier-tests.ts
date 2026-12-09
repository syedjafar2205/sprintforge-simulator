import { QUALIFIER_APTITUDE_PART1 } from "./qualifier-aptitude-part1";
import { QUALIFIER_APTITUDE_PART2 } from "./qualifier-aptitude-part2";
import { QUALIFIER_CODING_PART1 } from "./qualifier-coding-part1";
import { QUALIFIER_CODING_PART2 } from "./qualifier-coding-part2";
import {
  QUALIFIER_DURATION_MINUTES,
  QUALIFIER_PASSING_SCORE,
  type QualifierMockSpec,
  type QualifierQuestion,
} from "./qualifier-types";

export const QUALIFIER_ALL_APTITUDE: QualifierQuestion[] = [
  ...QUALIFIER_APTITUDE_PART1,
  ...QUALIFIER_APTITUDE_PART2,
];

export const QUALIFIER_ALL_CODING: QualifierQuestion[] = [
  ...QUALIFIER_CODING_PART1,
  ...QUALIFIER_CODING_PART2,
];

export const QUALIFIER_ALL_QUESTIONS: QualifierQuestion[] = [
  ...QUALIFIER_ALL_APTITUDE,
  ...QUALIFIER_ALL_CODING,
];

const MOCK_METADATA: Array<{
  mockNumber: number;
  title: string;
  companyPattern: string;
  subtitle: string;
}> = [
  {
    mockNumber: 1,
    title: "Qualifier Mock #1 · All-MNC Foundation",
    companyPattern: "TCS NQT + Infosys + Wipro Mix",
    subtitle: "Free campus qualifier mixing high-frequency arithmetic, output tracing, SQL & OOPs.",
  },
  {
    mockNumber: 2,
    title: "Qualifier Mock #2 · TCS NQT Pattern",
    companyPattern: "TCS NQT Foundation & Advanced",
    subtitle: "Modular remainders, P&C, static/pointer traps, SQL grouping & OS basics.",
  },
  {
    mockNumber: 3,
    title: "Qualifier Mock #3 · Infosys & InfyTQ",
    companyPattern: "Infosys Specialist & SE Pattern",
    subtitle: "Puzzles, data sufficiency, Python mutable defaults, 2D DP, NULL traps & trees.",
  },
  {
    mockNumber: 4,
    title: "Qualifier Mock #4 · Wipro NLTH",
    companyPattern: "Wipro National Level Talent Hunt",
    subtitle: "Trains, ratios, boxed Integer caching, sorting stability & networking layers.",
  },
  {
    mockNumber: 5,
    title: "Qualifier Mock #5 · Accenture Cognitive & Tech",
    companyPattern: "Accenture PSE & Core CS",
    subtitle: "Bitwise evaluation, work rates, two pointers, SQL duplicates & HTTP auth.",
  },
  {
    mockNumber: 6,
    title: "Qualifier Mock #6 · Cognizant GenC & Next",
    companyPattern: "Cognizant GenC Elevate",
    subtitle: "Replacement mixtures, probability, LEFT JOINs, atomic updates & Tries.",
  },
  {
    mockNumber: 7,
    title: "Qualifier Mock #7 · Capgemini Pseudo-Code",
    companyPattern: "Capgemini Game/Tech Qualifier",
    subtitle: "Capgemini loop/XOR dry runs, C macros, AVL rotations & isolation levels.",
  },
  {
    mockNumber: 8,
    title: "Qualifier Mock #8 · Zoho & Product Logic",
    companyPattern: "Zoho Campus & Product SDE-1",
    subtitle: "Logic puzzles, RLE/matrix rotation, Union-Find, LRU Cache & SQL self-joins.",
  },
  {
    mockNumber: 9,
    title: "Qualifier Mock #9 · Campus Mega Mock I",
    companyPattern: "Full-Length Multi-Company Sim #1",
    subtitle: "Time-pressured placement simulation covering Monotonic Stacks, CAP & P&C.",
  },
  {
    mockNumber: 10,
    title: "Qualifier Mock #10 · Final Placement Qualifier",
    companyPattern: "Full-Length Multi-Company Sim #2",
    subtitle: "Capstone readiness test with Two Sum, Merge Intervals, Upsert & Token Bucket.",
  },
];

export const QUALIFIER_MOCKS: QualifierMockSpec[] = MOCK_METADATA.map((meta) => {
  const apt = QUALIFIER_ALL_APTITUDE.filter((q) => q.mockNumber === meta.mockNumber);
  const coding = QUALIFIER_ALL_CODING.filter((q) => q.mockNumber === meta.mockNumber);
  return {
    id: `qualifier-mock-${meta.mockNumber}`,
    mockNumber: meta.mockNumber,
    title: meta.title,
    companyPattern: meta.companyPattern,
    subtitle: meta.subtitle,
    durationMinutes: QUALIFIER_DURATION_MINUTES,
    passingScore: QUALIFIER_PASSING_SCORE,
    isFreeStarter: meta.mockNumber === 1,
    questions: [...apt, ...coding],
  };
});

export function getQualifierMockById(id: string): QualifierMockSpec | undefined {
  return QUALIFIER_MOCKS.find((m) => m.id === id);
}
