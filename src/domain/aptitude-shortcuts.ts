export type AptitudeCategoryId = "quant" | "reasoning" | "core_cs";

export interface AptitudeShortcutTopic {
  id: string;
  category: AptitudeCategoryId;
  title: string;
  badge: string;
  shortcutFormula: string;
  plainRule: string;
  visualSteps: Array<{ label: string; detail: string; highlight?: string }>;
  workedExample: {
    question: string;
    fastSteps: string[];
    answer: string;
  };
  trapWarning: string;
  quickCheck: {
    question: string;
    options: [string, string, string, string];
    correctIdx: 0 | 1 | 2 | 3;
    explanation: string;
  };
}

export const APTITUDE_SHORTCUT_TOPICS: AptitudeShortcutTopic[] = [
  {
    id: "apt-percentages",
    category: "quant",
    title: "Percentages & Successive Change",
    badge: "3-Sec Trick",
    shortcutFormula: "Net % Change = a + b + (a × b) / 100",
    plainRule:
      "Never calculate twice from 100 when a price rises by a% and drops by b% — plug directly into the successive formula (use negative sign for decrease).",
    visualSteps: [
      { label: "Step 1 · Mark Signs", detail: "+20% rise -> a = +20; 10% drop -> b = -10", highlight: "+20, -10" },
      { label: "Step 2 · Add + Cross Term", detail: "20 + (-10) + (20 × -10)/100 = 10 - 2", highlight: "+8%" },
      { label: "Step 3 · Fraction Memory", detail: "1/8 = 12.5%, 1/6 = 16.67%, 1/3 = 33.33%, 3/8 = 37.5%", highlight: "Instant" },
    ],
    workedExample: {
      question: "A laptop price increases by 20% and then gets a 20% discount. What is the net change?",
      fastSteps: [
        "Use a = +20, b = -20",
        "Net % = 20 - 20 + (20 × -20)/100 = -4%",
      ],
      answer: "4% Net Decrease (always -(x²/100)% when +x% and -x% are equal)",
    },
    trapWarning: "Students often answer '0% change' for +20% then -20%. Because the second 20% applies on the larger base (120), it ALWAYS loses x²/100%.",
    quickCheck: {
      question: "A shirt price rises 10% then rises another 10%. What is the total percentage increase?",
      options: ["20%", "21%", "19%", "22%"],
      correctIdx: 1,
      explanation: "10 + 10 + (10 × 10)/100 = 21%.",
    },
  },
  {
    id: "apt-profit-loss",
    category: "quant",
    title: "Profit, Loss & Markup Discount",
    badge: "CP-MP Ratio",
    shortcutFormula: "CP / MP = (100 - Discount%) / (100 + Profit%)",
    plainRule:
      "Profit % is always calculated on Cost Price (CP), while Discount % is always calculated on Marked Price (MP). The CP/MP ratio skips all algebra.",
    visualSteps: [
      { label: "Base 1 · Cost Price", detail: "Profit / Loss always sits on CP", highlight: "CP -> SP" },
      { label: "Base 2 · Marked Price", detail: "Discount always sits on MP", highlight: "MP -> SP" },
      { label: "Direct Ratio", detail: "CP : MP = (100 - D) : (100 + P)", highlight: "1-Line Solve" },
    ],
    workedExample: {
      question: "After giving a 10% discount, a seller still earns 20% profit. If CP = ₹900, find Marked Price.",
      fastSteps: [
        "CP / MP = (100 - 10) / (100 + 20) = 90 / 120 = 3 / 4",
        "Since 3 parts = ₹900, 1 part = ₹300 -> MP (4 parts) = ₹1,200",
      ],
      answer: "₹1,200",
    },
    trapWarning: "Never subtract Discount % directly from Markup % — always apply discount on the marked-up price or use the CP/MP ratio.",
    quickCheck: {
      question: "An item bought for ₹800 is sold for ₹1,000. What is the profit percentage?",
      options: ["20%", "25%", "18%", "30%"],
      correctIdx: 1,
      explanation: "Profit = ₹200 on CP ₹800 -> (200 / 800) × 100 = 25%.",
    },
  },
  {
    id: "apt-tsd",
    category: "quant",
    title: "Time, Speed, Distance & Trains",
    badge: "5/18 Rule",
    shortcutFormula: "km/h × (5/18) = m/s · Avg Speed (same dist) = 2xy / (x + y)",
    plainRule:
      "Convert km/h to m/s with 5/18. For two trains moving in opposite directions, ADD speeds; in the same direction, SUBTRACT speeds.",
    visualSteps: [
      { label: "Unit Convert", detail: "72 km/h × 5/18 = 20 m/s", highlight: "× 5/18" },
      { label: "Opposite Dir", detail: "Relative Speed = S1 + S2 (fast crossing)", highlight: "S1 + S2" },
      { label: "Same Dir", detail: "Relative Speed = |S1 - S2| (overtaking)", highlight: "|S1 - S2|" },
    ],
    workedExample: {
      question: "You drive to college at 40 km/h and return the same route at 60 km/h. Find average speed.",
      fastSteps: [
        "Same distance both ways -> Harmonic Mean: 2xy / (x + y)",
        "2 × 40 × 60 / (40 + 60) = 4800 / 100 = 48 km/h",
      ],
      answer: "48 km/h (NOT 50 km/h!)",
    },
    trapWarning: "Never take (x + y)/2 when distance is equal — you spend MORE time at the slower speed, so average speed is always lower than the simple mean.",
    quickCheck: {
      question: "A 150m train runs at 54 km/h. How many seconds does it take to cross an electric pole?",
      options: ["8 s", "10 s", "12 s", "15 s"],
      correctIdx: 1,
      explanation: "54 km/h × 5/18 = 15 m/s. Time = 150 / 15 = 10 seconds.",
    },
  },
  {
    id: "apt-time-work",
    category: "quant",
    title: "Time & Work (LCM Unit Method)",
    badge: "Zero Fractions",
    shortcutFormula: "Total Work = LCM(A, B) · Efficiency = Total Work / Days",
    plainRule:
      "Stop writing 1/A + 1/B fractions! Pick Total Work = LCM of days so every person's daily work is a clean whole number.",
    visualSteps: [
      { label: "Step 1 · Pick LCM", detail: "A = 12 days, B = 15 days -> Total Work = 60 units", highlight: "60 units" },
      { label: "Step 2 · Daily Rate", detail: "A = 60/12 = 5/day, B = 60/15 = 4/day", highlight: "5 + 4 = 9/day" },
      { label: "Step 3 · Divide", detail: "Together = 60 / 9 = 6.67 days", highlight: "6⅔ days" },
    ],
    workedExample: {
      question: "A finishes a sprint task in 10 days, B in 15 days. How long if both work together?",
      fastSteps: [
        "LCM(10, 15) = 30 units",
        "A = 3 units/day, B = 2 units/day -> Combined = 5 units/day",
        "Days = 30 / 5 = 6 days",
      ],
      answer: "6 days",
    },
    trapWarning: "If a worker leaves after k days, simply subtract (k × combined daily rate) from Total Work and divide the remainder by the staying worker's rate.",
    quickCheck: {
      question: "Pipe A fills a tank in 6 hours and Pipe B fills it in 3 hours. Together, how many hours?",
      options: ["4.5 hrs", "2 hrs", "3 hrs", "1.5 hrs"],
      correctIdx: 1,
      explanation: "LCM(6, 3) = 6 units. Rates: 1 + 2 = 3 units/hr -> 6 / 3 = 2 hours.",
    },
  },
  {
    id: "apt-alligation",
    category: "quant",
    title: "Ratios, Mixtures & Alligation",
    badge: "Criss-Cross",
    shortcutFormula: "Qty(Cheap) / Qty(Dear) = (Dear - Mean) / (Mean - Cheap)",
    plainRule:
      "When mixing two items with known averages/prices to hit a target mean, subtract diagonally to get the exact mixing ratio in 5 seconds.",
    visualSteps: [
      { label: "Top Row", detail: "Write Cheap (C) on left, Dear (D) on right", highlight: "C     D" },
      { label: "Center Mean", detail: "Place desired Mean (M) in the middle", highlight: "M" },
      { label: "Diagonal Diff", detail: "Left ratio = (D - M), Right ratio = (M - C)", highlight: "(D-M) : (M-C)" },
    ],
    workedExample: {
      question: "In what ratio should ₹40/kg rice and ₹60/kg rice be mixed to get a ₹48/kg mixture?",
      fastSteps: [
        "Left = 60 - 48 = 12",
        "Right = 48 - 40 = 8",
        "Ratio = 12 : 8 = 3 : 2",
      ],
      answer: "3 : 2",
    },
    trapWarning: "Mean (M) must always lie strictly between Cheap (C) and Dear (D). Always keep units identical (e.g., all CP, never mix CP and SP).",
    quickCheck: {
      question: "A 40L mixture has milk:water = 3:1. How many liters of milk are in it?",
      options: ["10 L", "25 L", "30 L", "32 L"],
      correctIdx: 2,
      explanation: "Total parts = 3 + 1 = 4 -> 1 part = 10L -> Milk = 3 × 10 = 30 L.",
    },
  },
  {
    id: "apt-pnc-prob",
    category: "quant",
    title: "Permutations, Combinations & Probability",
    badge: "Order Check",
    shortcutFormula: "nPr (Order matters) · nCr = nPr / r! (Selection only) · P(E) = 1 - P(not E)",
    plainRule:
      "Ask one question first: does swapping A and B create a NEW result? Yes -> Permutation (Arrange). No -> Combination (Choose). For 'at least one', use 1 - P(none).",
    visualSteps: [
      { label: "Arrange (nPr)", detail: "Passwords, ranks, seating order", highlight: "AB ≠ BA" },
      { label: "Choose (nCr)", detail: "Teams, handshakes, committees", highlight: "AB = BA" },
      { label: "At Least One", detail: "Compute 1 - P(zero hits) to save 3 steps", highlight: "1 - P(0)" },
    ],
    workedExample: {
      question: "Two fair coins are tossed. What is the probability of getting at least one Head?",
      fastSteps: [
        "P(no Heads) = P(TT) = 1/4",
        "P(at least one Head) = 1 - 1/4 = 3/4",
      ],
      answer: "3/4 (75%)",
    },
    trapWarning: "Handshakes among n people is n(n-1)/2 (Combination), not n(n-1) — each handshake pairs 2 people once.",
    quickCheck: {
      question: "How many ways can you choose a 2-student pair from 5 students?",
      options: ["20", "10", "25", "15"],
      correctIdx: 1,
      explanation: "Order doesn't matter -> 5C2 = (5 × 4) / 2 = 10.",
    },
  },
  {
    id: "apt-syllogism",
    category: "reasoning",
    title: "Syllogisms & Seating Logic",
    badge: "Venn First",
    shortcutFormula: "All A are B -> A inside B · Definite conclusion must hold in ALL valid diagrams",
    plainRule:
      "Draw the minimum-overlap Venn diagram first. A conclusion is TRUE only if it is impossible to break it with an alternate valid Venn drawing.",
    visualSteps: [
      { label: "All A are B", detail: "Circle A completely inside Circle B", highlight: "A ⊂ B" },
      { label: "Some A are B", detail: "At least one shared dot between A and B", highlight: "A ∩ B ≠ ∅" },
      { label: "Either-Or Pair", detail: "Complementary pair (Some + No) when both fail individually", highlight: "Either 1 or 2" },
    ],
    workedExample: {
      question: "Statements: All devs are coders. Some coders are gamers. Does 'Some devs are gamers' definitely follow?",
      fastSteps: [
        "Devs sits inside Coders. Gamers can overlap Coders OUTSIDE Devs.",
        "Since a valid diagram exists with zero Dev-Gamer overlap, it does NOT definitely follow.",
      ],
      answer: "Does NOT definitely follow (it is only a possibility).",
    },
    trapWarning: "Never confuse 'Possible' with 'Definitely True'. Only mark TRUE if every single valid diagram forces it.",
    quickCheck: {
      question: "If All Cats are Animals and All Animals breathe, which statement definitely follows?",
      options: ["All Animals are Cats", "All Cats breathe", "Some Cats don't breathe", "None"],
      correctIdx: 1,
      explanation: "Cats ⊂ Animals ⊂ Breathing things -> therefore All Cats breathe.",
    },
  },
  {
    id: "apt-core-cs",
    category: "core_cs",
    title: "Core CS Rapid-Fire (OS · DBMS · CN · OOPs)",
    badge: "Interview Gold",
    shortcutFormula: "Deadlock = 4 Coffman Conditions · ACID · TCP (Reliable) vs UDP (Fast)",
    plainRule:
      "Campus technical MCQs repeat the same 4 high-yield pillars: OS Deadlocks/Paging, DBMS Normalization/ACID, Networking TCP/HTTP, and OOPs Polymorphism.",
    visualSteps: [
      { label: "OS Deadlock", detail: "Mutual Exclusion + Hold & Wait + No Preemption + Circular Wait", highlight: "All 4 Needed" },
      { label: "DBMS Normal Forms", detail: "1NF atomic · 2NF no partial dep · 3NF no transitive dep", highlight: "1NF->2NF->3NF" },
      { label: "TCP vs UDP", detail: "TCP: 3-way handshake, ordered, reliable · UDP: connectionless, low latency", highlight: "HTTP vs Video" },
    ],
    workedExample: {
      question: "Which normal form removes transitive dependencies (A -> B -> C where B is non-key)?",
      fastSteps: [
        "1NF = Atomic values; 2NF = No partial dependency on composite key",
        "3NF = Removes transitive dependency among non-prime attributes",
      ],
      answer: "Third Normal Form (3NF)",
    },
    trapWarning: "Method Overloading is Compile-Time polymorphism (same class, different params); Method Overriding is Run-Time polymorphism (subclass).",
    quickCheck: {
      question: "Which protocol uses a 3-way handshake (SYN, SYN-ACK, ACK) to guarantee ordered delivery?",
      options: ["UDP", "ICMP", "TCP", "ARP"],
      correctIdx: 2,
      explanation: "TCP establishes a reliable connection via SYN -> SYN-ACK -> ACK before sending data.",
    },
  },
];
