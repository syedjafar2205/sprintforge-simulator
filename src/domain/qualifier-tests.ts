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
    title: "Qualifier Mock #1 · 2026 Industry Foundation OA",
    companyPattern: "Service + Product 2026 OA Mix",
    subtitle: "Recent campus & product OA mix: JS Event Loop, SQL DENSE_RANK, REST validation & BST search.",
  },
  {
    mockNumber: 2,
    title: "Qualifier Mock #2 · Core Aptitude, APIs & Coding",
    companyPattern: "National Qualifier Prime & Digital",
    subtitle: "HTTP 429 rate limiting, ACID UPI transactions, HashMap contracts, BFS & SQL grouping.",
  },
  {
    mockNumber: 3,
    title: "Qualifier Mock #3 · Specialist Programmer",
    companyPattern: "System Engineer & Specialist Pattern",
    subtitle: "Puzzles, data sufficiency, Python mutable defaults, 2D DP, NULL traps & trees.",
  },
  {
    mockNumber: 4,
    title: "Qualifier Mock #4 · Campus Talent Hunt",
    companyPattern: "Graduate Engineer Talent Track",
    subtitle: "Trains, ratios, boxed Integer caching, sorting stability & networking layers.",
  },
  {
    mockNumber: 5,
    title: "Qualifier Mock #5 · Cognitive & Tech Core",
    companyPattern: "Software Engineering & Core CS",
    subtitle: "Bitwise evaluation, work rates, two pointers, SQL duplicates & HTTP auth.",
  },
  {
    mockNumber: 6,
    title: "Qualifier Mock #6 · Next-Gen Full-Stack",
    companyPattern: "Full-Stack & Database Elevate",
    subtitle: "Replacement mixtures, probability, LEFT JOINs, atomic updates & Tries.",
  },
  {
    mockNumber: 7,
    title: "Qualifier Mock #7 · Pseudo-Code & Logic",
    companyPattern: "Tech Assessment & Logic Qualifier",
    subtitle: "Loop/XOR dry runs, C macros, AVL rotations & SQL isolation levels.",
  },
  {
    mockNumber: 8,
    title: "Qualifier Mock #8 · Product SDE-1 Logic",
    companyPattern: "Product Engineering Campus SDE-1",
    subtitle: "Logic puzzles, RLE/matrix rotation, Union-Find, LRU Cache & SQL self-joins.",
  },
  {
    mockNumber: 9,
    title: "Qualifier Mock #9 · Campus Mega Mock I",
    companyPattern: "Full-Length Industry Sim #1",
    subtitle: "Time-pressured placement simulation covering Monotonic Stacks, CAP & P&C.",
  },
  {
    mockNumber: 10,
    title: "Qualifier Mock #10 · Final Placement Qualifier",
    companyPattern: "Full-Length Industry Sim #2",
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
    isFreeStarter: false,
    questions: [...apt, ...coding],
  };
});

export function getQualifierMockById(id: string): QualifierMockSpec | undefined {
  return QUALIFIER_MOCKS.find((m) => m.id === id);
}
