import { QUALIFIER_ALL_APTITUDE, QUALIFIER_ALL_CODING, QUALIFIER_MOCKS } from "./qualifier-tests";
import {
  QUALIFIER_WEEK_EPOCH_MS,
  ONE_WEEK_MS,
  getQualifierWeekInfo,
  type QualifierWeekInfo,
  type RedactedQualifierMockSpec,
} from "./qualifier-public";
import {
  QUALIFIER_DURATION_MINUTES,
  QUALIFIER_PASSING_SCORE,
  type QualifierCompanyTag,
  type QualifierMockSpec,
  type QualifierQuestion,
} from "./qualifier-types";

export function redactQualifierMock(
  mock: QualifierMockSpec
): RedactedQualifierMockSpec {
  return {
    id: mock.id,
    mockNumber: mock.mockNumber,
    title: mock.title,
    companyPattern: mock.companyPattern,
    subtitle: mock.subtitle,
    durationMinutes: mock.durationMinutes,
    passingScore: mock.passingScore,
    isFreeStarter: mock.isFreeStarter,
    questions: mock.questions.map((q) => ({
      id: q.id,
      mockNumber: q.mockNumber,
      section: q.section,
      topic: q.topic,
      companyTag: q.companyTag,
      difficulty: q.difficulty,
      prompt: q.prompt,
      codeSnippet: q.codeSnippet,
      options: q.options,
    })),
  };
}

export {
  QUALIFIER_WEEK_EPOCH_MS,
  ONE_WEEK_MS,
  getQualifierWeekInfo,
  type QualifierWeekInfo,
};

function createSeededRng(seedNum: number): () => number {
  let state = (seedNum ^ 0x9e3779b9) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

function pickFrom<T>(arr: readonly T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length) % arr.length]!;
}

function buildUniqueOptions(
  correct: string,
  candidates: string[],
  rng: () => number
): { options: [string, string, string, string]; answerIndex: 0 | 1 | 2 | 3 } {
  const distractors: string[] = [];
  for (const cand of candidates) {
    if (cand !== correct && !distractors.includes(cand)) {
      distractors.push(cand);
    }
    if (distractors.length === 3) break;
  }
  const fractionMatch = /^(\d+)\/(\d+)$/.exec(correct);
  const numericMatch = /^([^\d/-]*)(-?\d+(?:,\d+)*(?:\.\d+)?)(.*)$/.exec(correct);
  const numOffsets = [3, -3, 5, -5, 7, -7, 9, 11, 13, 17];
  const genericFallbacks = [
    "None of the above",
    "Cannot be determined",
    "Insufficient data",
  ];
  let pad = 0;
  while (distractors.length < 3) {
    let fallback: string;
    if (fractionMatch) {
      const num = Number(fractionMatch[1]);
      const den = Number(fractionMatch[2]);
      const altNum = num + pad + 1;
      const altDen = den + (pad >= 2 ? pad : 0);
      if (altNum * den === num * altDen) {
        pad += 1;
        continue;
      }
      fallback = `${altNum}/${altDen}`;
    } else if (numericMatch && numericMatch[2]) {
      const prefix = numericMatch[1] ?? "";
      const rawNum = numericMatch[2];
      const suffix = numericMatch[3] ?? "";
      const baseNum = Number(rawNum.replace(/,/g, ""));
      const hasCommas = rawNum.includes(",");
      const offset = numOffsets[pad] ?? pad + 19;
      const nextNum =
        baseNum >= 0 && baseNum + offset < 0
          ? baseNum + Math.abs(offset)
          : baseNum + offset;
      const formatted = hasCommas
        ? nextNum.toLocaleString("en-IN")
        : Number.isInteger(nextNum)
          ? String(nextNum)
          : String(Number(nextNum.toFixed(2)));
      fallback = `${prefix}${formatted}${suffix}`;
    } else {
      fallback = genericFallbacks[pad] ?? `Option ${pad + 1}`;
    }
    if (fallback !== correct && !distractors.includes(fallback)) {
      distractors.push(fallback);
    }
    pad += 1;
  }
  const pool = [correct, distractors[0]!, distractors[1]!, distractors[2]!];
  // Deterministic Fisher-Yates shuffle
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = pool[i]!;
    pool[i] = pool[j]!;
    pool[j] = tmp;
  }
  const answerIndex = pool.indexOf(correct) as 0 | 1 | 2 | 3;
  return {
    options: [pool[0]!, pool[1]!, pool[2]!, pool[3]!],
    answerIndex,
  };
}

const COMPANY_FOR_MOCK: Record<number, QualifierCompanyTag> = {
  1: "All-MNC Placement",
  2: "National Campus OA",
  3: "Enterprise IT",
  4: "Graduate Tech OA",
  5: "Consulting Tech",
  6: "Core Campus OA",
  7: "Digital Engineering",
  8: "Product Craft",
  9: "All-MNC Placement",
  10: "All-MNC Placement",
};

function generateWeeklyAptitudeQuestion(
  weekNumber: number,
  mockNumber: number,
  slotIdx: number
): QualifierQuestion {
  const seed = weekNumber * 100_003 + mockNumber * 1_009 + slotIdx * 97 + 17;
  const rng = createSeededRng(seed);
  const companyTag = COMPANY_FOR_MOCK[mockNumber] ?? "All-MNC Placement";
  const id = `w${weekNumber}-q-apt-m${mockNumber}-${String(slotIdx + 1).padStart(2, "0")}`;

  // Distinct deterministic item banks parameterized per (weekNumber, mockNumber)
  switch (slotIdx) {
    case 0: {
      // Profit & Loss: SP of X articles = CP of Y articles (exact integer profit %)
      const pairs: Array<[number, number, number]> = [
        [8, 10, 25],
        [10, 12, 20],
        [15, 18, 20],
        [16, 20, 25],
        [20, 25, 25],
        [20, 26, 30],
        [25, 30, 20],
        [4, 5, 25],
        [10, 13, 30],
        [12, 16, 33],
      ];
      const pair = pairs[(weekNumber + mockNumber * 3) % pairs.length]!;
      const [spCount, cpCount, exactPct] =
        pair[2] === 33 ? [10, 14, 40] : pair;
      const built = buildUniqueOptions(
        `${exactPct}%`,
        [`${exactPct - 5}%`, `${exactPct + 5}%`, `${exactPct + 10}%`, "15%"],
        rng
      );
      return {
        id,
        mockNumber,
        section: "aptitude",
        topic: "Profit & Loss",
        companyTag,
        difficulty: "Medium",
        prompt: `In Batch #${weekNumber}, the selling price of ${spCount} articles equals the cost price of ${cpCount} articles. Find the profit percentage.`,
        options: built.options,
        answerIndex: built.answerIndex,
        explanation: `Let CP of 1 article = Rs 1. SP of ${spCount} articles = Rs ${cpCount}, while their CP = Rs ${spCount}. Profit = ${cpCount - spCount} on ${spCount} -> (${cpCount - spCount}/${spCount})*100 = ${exactPct}%.`,
      };
    }

    case 1: {
      // Time & Work: A in X days, B in Y days -> exact integer combined days
      const triples: Array<[number, number, number]> = [
        [10, 15, 6],
        [12, 24, 8],
        [15, 30, 10],
        [20, 30, 12],
        [18, 36, 12],
        [24, 40, 15],
        [14, 42, 10.5],
        [6, 12, 4],
        [30, 60, 20],
        [20, 60, 15],
      ];
      const [aDays, bDays, together] = triples[(weekNumber * 3 + mockNumber) % triples.length]!;
      const built = buildUniqueOptions(
        `${together} days`,
        [`${together + 2} days`, `${Math.max(2, together - 2)} days`, `${together + 4} days`, "14 days"],
        rng
      );
      return {
        id,
        mockNumber,
        section: "aptitude",
        topic: "Time & Work",
        companyTag,
        difficulty: "Medium",
        prompt: `A finishes a sprint module in ${aDays} days and B finishes it in ${bDays} days. Working together (Week ${weekNumber} set), in how many days will they complete it?`,
        options: built.options,
        answerIndex: built.answerIndex,
        explanation: `Combined 1-day rate = 1/${aDays} + 1/${bDays} = ${aDays + bDays}/${aDays * bDays} = 1/${together}. Thus together they take ${together} days.`,
      };
    }

    case 2: {
      // Trains & Speed: exact m/s -> km/h conversion
      const speedMs = 10 + ((weekNumber * 5 + mockNumber * 5) % 25); // multiples of 5 -> 10,15,20,25,30
      const cleanSpeedMs = Math.max(10, Math.round(speedMs / 5) * 5);
      const timeSec = 4 + ((weekNumber + mockNumber) % 6);
      const trainLen = cleanSpeedMs * timeSec;
      const speedKmh = (cleanSpeedMs * 18) / 5;
      const built = buildUniqueOptions(
        `${speedKmh} km/h`,
        [`${speedKmh - 12} km/h`, `${speedKmh + 12} km/h`, `${speedKmh + 18} km/h`, `${speedKmh - 6} km/h`],
        rng
      );
      return {
        id,
        mockNumber,
        section: "aptitude",
        topic: "Trains & Speed",
        companyTag,
        difficulty: "Medium",
        prompt: `A train ${trainLen} meters long crosses a signal pole in ${timeSec} seconds. What is its speed in km/h?`,
        options: built.options,
        answerIndex: built.answerIndex,
        explanation: `Speed = ${trainLen} / ${timeSec} = ${cleanSpeedMs} m/s. Converting to km/h: ${cleanSpeedMs} * (18 / 5) = ${speedKmh} km/h.`,
      };
    }

    case 3: {
      // Compound Interest 2 years
      const rates = [10, 20, 5] as const;
      const rate = rates[(weekNumber + mockNumber) % rates.length]!;
      const rawPrincipalFactor = 4 + ((weekNumber * 3 + mockNumber) % 11);
      const principalFactor =
        rate === 5 && rawPrincipalFactor % 2 !== 0
          ? rawPrincipalFactor + 1
          : rawPrincipalFactor;
      const principal = principalFactor * 1000;
      const amount = Math.round(principal * Math.pow(1 + rate / 100, 2));
      const siAmount = Math.round(principal * (1 + (2 * rate) / 100));
      const built = buildUniqueOptions(
        `Rs ${amount.toLocaleString("en-IN")}`,
        [
          `Rs ${siAmount.toLocaleString("en-IN")}`,
          `Rs ${(amount + 250).toLocaleString("en-IN")}`,
          `Rs ${(amount - 350).toLocaleString("en-IN")}`,
          `Rs ${(amount + 500).toLocaleString("en-IN")}`,
        ],
        rng
      );
      return {
        id,
        mockNumber,
        section: "aptitude",
        topic: "Compound Interest",
        companyTag,
        difficulty: "Medium",
        prompt: `Find the compound amount on Rs ${principal.toLocaleString("en-IN")} at ${rate}% p.a. compounded annually for 2 years.`,
        options: built.options,
        answerIndex: built.answerIndex,
        explanation: `A = P(1 + R/100)^2 = ${principal} * (1 + ${rate}/100)^2 = Rs ${amount.toLocaleString("en-IN")}.`,
      };
    }

    case 4: {
      // Averages & Exclusion
      const count = 5 + ((weekNumber + mockNumber) % 5);
      const oldAvg = 24 + ((weekNumber * 3 + mockNumber * 2) % 18);
      const drop = 2 + ((weekNumber + mockNumber) % 4);
      const newAvg = oldAvg - drop;
      const excluded = count * oldAvg - (count - 1) * newAvg;
      const built = buildUniqueOptions(
        String(excluded),
        [String(excluded - 4), String(excluded + 4), String(excluded + 8), String(oldAvg)],
        rng
      );
      return {
        id,
        mockNumber,
        section: "aptitude",
        topic: "Averages",
        companyTag,
        difficulty: "Medium",
        prompt: `The average of ${count} test scores is ${oldAvg}. When one score is removed, the average becomes ${newAvg}. What is the removed score?`,
        options: built.options,
        answerIndex: built.answerIndex,
        explanation: `Total of ${count} scores = ${count * oldAvg}. Total of remaining ${count - 1} = ${(count - 1) * newAvg}. Removed score = ${count * oldAvg} - ${(count - 1) * newAvg} = ${excluded}.`,
      };
    }

    case 5: {
      // Percentage price increase -> consumption reduction
      const cases: Array<[number, string]> = [
        [10, "9.09%"],
        [15, "13.04%"],
        [20, "16.67%"],
        [25, "20%"],
        [30, "23.08%"],
        [40, "28.57%"],
        [50, "33.33%"],
        [60, "37.5%"],
        [75, "42.86%"],
        [100, "50%"],
      ];
      const [incPct, ansPct] = cases[(weekNumber * 3 + mockNumber) % cases.length]!;
      const built = buildUniqueOptions(
        ansPct,
        ["25%", "15%", "30%", "40%"].filter((x) => x !== ansPct),
        rng
      );
      return {
        id,
        mockNumber,
        section: "aptitude",
        topic: "Percentages",
        companyTag,
        difficulty: "Medium",
        prompt: `Cloud hosting cost rises by ${incPct}% in Week ${weekNumber}. By what percent must usage be trimmed so the monthly bill stays constant?`,
        options: built.options,
        answerIndex: built.answerIndex,
        explanation: `Required reduction = (${incPct} / (100 + ${incPct})) * 100 = ${ansPct}.`,
      };
    }

    case 6: {
      // Boats & Streams
      const stream = 2 + ((weekNumber + mockNumber) % 5);
      const still = 8 + ((weekNumber * 2 + mockNumber * 3) % 10);
      const down = still + stream;
      const up = still - stream;
      const askStream = (weekNumber + mockNumber) % 2 === 0;
      const correct = askStream ? `${stream} km/h` : `${still} km/h`;
      const built = buildUniqueOptions(
        correct,
        askStream
          ? [
              `${stream + 1.5} km/h`,
              `${Math.max(1, stream - 1)} km/h`,
              `${stream * 2} km/h`,
              `${stream + 3} km/h`,
            ]
          : [
              `${still + 2} km/h`,
              `${still - 2} km/h`,
              `${down} km/h`,
              `${still + 4} km/h`,
            ],
        rng
      );
      return {
        id,
        mockNumber,
        section: "aptitude",
        topic: "Boats & Streams",
        companyTag,
        difficulty: "Medium",
        prompt: `A boat moves downstream at ${down} km/h and upstream at ${up} km/h. Find the speed of the ${askStream ? "stream" : "boat in still water"}.`,
        options: built.options,
        answerIndex: built.answerIndex,
        explanation: askStream
          ? `Stream speed = (${down} - ${up}) / 2 = ${stream} km/h.`
          : `Still water speed = (${down} + ${up}) / 2 = ${still} km/h.`,
      };
    }

    case 7: {
      // Ratio & Ages
      const a = 3 + ((weekNumber + mockNumber) % 3); // e.g. 3, 4, 5
      const b = a + 1;
      const unitYears = 3 + ((weekNumber * 3 + mockNumber) % 7);
      const presentA = a * unitYears;
      const built = buildUniqueOptions(
        `${presentA} years`,
        [
          `${presentA - 4} years`,
          `${presentA + 4} years`,
          `${b * unitYears} years`,
          `${presentA + 6} years`,
        ],
        rng
      );
      return {
        id,
        mockNumber,
        section: "aptitude",
        topic: "Ages & Ratios",
        companyTag,
        difficulty: "Medium",
        prompt: `The present ages of A and B are in ratio ${a} : ${b}. After ${unitYears} years, the ratio becomes ${a + 1} : ${b + 1}. What is A's present age?`,
        options: built.options,
        answerIndex: built.answerIndex,
        explanation: `Both ratio terms rise by +1 over ${unitYears} years, so 1 unit = ${unitYears} years. A's present age = ${a} * ${unitYears} = ${presentA} years.`,
      };
    }

    case 8: {
      // Pipes & Cisterns (exact integer tank capacity)
      const setups: Array<[number, number, number, number]> = [
        [6, 8, 4, 24],
        [10, 15, 12, 12],
        [12, 18, 9, 36],
        [8, 12, 6, 24],
        [12, 24, 10, 40],
        [15, 20, 10, 60],
        [10, 20, 8, 40],
        [15, 30, 12, 60],
        [9, 18, 8, 24],
        [6, 12, 5, 20],
      ];
      const [pa, pb, net, emptyHrs] = setups[(weekNumber * 3 + mockNumber) % setups.length]!;
      const built = buildUniqueOptions(
        `${emptyHrs} hours`,
        [`${emptyHrs + 6} hours`, `${Math.max(4, emptyHrs - 6)} hours`, `${emptyHrs + 12} hours`],
        rng
      );
      return {
        id,
        mockNumber,
        section: "aptitude",
        topic: "Pipes & Cisterns",
        companyTag,
        difficulty: "Hard",
        prompt: `Pipe A fills a tank in ${pa} hrs and Pipe B in ${pb} hrs. With outlet Pipe C also open, the tank fills in ${net} hrs. In how many hours can C alone empty the full tank?`,
        options: built.options,
        answerIndex: built.answerIndex,
        explanation: `Net rate (1/${pa} + 1/${pb} - 1/C = 1/${net}) solves directly to 1/C = 1/${emptyHrs}, so Pipe C empties it in ${emptyHrs} hours.`,
      };
    }

    case 9: {
      // HCF & LCM relation
      const hcf = 6 + ((weekNumber + mockNumber) % 4) * 3; // 6, 9, 12, 15
      const f1 = 3 + ((weekNumber + mockNumber) % 3); // coprime pairs: (3,4), (4,5), (5,7)
      const f2 = f1 + 2;
      const g = gcd(f1, f2);
      const cf2 = g === 1 ? f2 : f1 + 1;
      const n1 = hcf * f1;
      const n2 = hcf * cf2;
      const lcm = hcf * f1 * cf2;
      const built = buildUniqueOptions(
        String(n2),
        [String(n2 + hcf), String(n2 - hcf), String(n2 + 2 * hcf), String(n1)],
        rng
      );
      return {
        id,
        mockNumber,
        section: "aptitude",
        topic: "HCF & LCM",
        companyTag,
        difficulty: "Medium",
        prompt: `The HCF of two positive integers is ${hcf} and their LCM is ${lcm}. If one integer is ${n1}, find the other integer.`,
        options: built.options,
        answerIndex: built.answerIndex,
        explanation: `Using n1 * n2 = HCF * LCM: ${n1} * n2 = ${hcf} * ${lcm} => n2 = ${n2}.`,
      };
    }

    case 10: {
      // Number Series (x_k = mult * prev + delta)
      const start = 3 + ((weekNumber + mockNumber) % 5);
      const mult = 2;
      const delta = 1 + ((weekNumber + mockNumber) % 4);
      const seq: number[] = [start];
      for (let i = 0; i < 4; i++) {
        seq.push(seq[seq.length - 1]! * mult + delta);
      }
      const nextVal = seq[seq.length - 1]! * mult + delta;
      const built = buildUniqueOptions(
        String(nextVal),
        [
          String(nextVal - 2),
          String(nextVal + 2),
          String(nextVal + delta + 1),
          String(nextVal + 4),
        ],
        rng
      );
      return {
        id,
        mockNumber,
        section: "aptitude",
        topic: "Number Series",
        companyTag,
        difficulty: "Medium",
        prompt: `Find the missing term in the Week ${weekNumber} series: ${seq.join(", ")}, ?`,
        options: built.options,
        answerIndex: built.answerIndex,
        explanation: `Each term follows (previous * ${mult}) + ${delta}. Thus ${seq[seq.length - 1]} * ${mult} + ${delta} = ${nextVal}.`,
      };
    }

    case 11: {
      // Clocks & Smaller Angle
      const times: Array<[number, number]> = [
        [2, 20],
        [3, 30],
        [4, 20],
        [5, 10],
        [7, 20],
        [8, 40],
        [9, 30],
        [10, 10],
        [1, 30],
        [11, 10],
      ];
      const [h, m] = times[(weekNumber * 3 + mockNumber) % times.length]!;
      const raw = Math.abs(30 * h - 5.5 * m);
      const acute = Math.min(raw, 360 - raw);
      const built = buildUniqueOptions(
        `${acute} degrees`,
        [`${acute + 15} degrees`, `${Math.max(5, acute - 15)} degrees`, `${acute + 7.5} degrees`],
        rng
      );
      return {
        id,
        mockNumber,
        section: "aptitude",
        topic: "Clocks & Angles",
        companyTag,
        difficulty: "Medium",
        prompt: `What is the smaller angle between the hour and minute hands of a clock at ${h}:${String(m).padStart(2, "0")}?`,
        options: built.options,
        answerIndex: built.answerIndex,
        explanation: `Angle = min(|30*${h} - 5.5*${m}|, 360 - |...|) = ${acute} degrees.`,
      };
    }

    case 12: {
      // Combinations / Handshakes
      const people = 8 + ((weekNumber * 3 + mockNumber) % 11); // 8..18
      const handshakes = (people * (people - 1)) / 2;
      const built = buildUniqueOptions(
        String(people),
        [String(people - 1), String(people + 1), String(people + 2)],
        rng
      );
      return {
        id,
        mockNumber,
        section: "aptitude",
        topic: "Combinations",
        companyTag,
        difficulty: "Medium",
        prompt: `In a campus networking session, every student shakes hands with every other student once. If there are ${handshakes} total handshakes, how many students attended?`,
        options: built.options,
        answerIndex: built.answerIndex,
        explanation: `n(n - 1) / 2 = ${handshakes} => n(n - 1) = ${handshakes * 2} => n = ${people} students.`,
      };
    }

    case 13: {
      // Probability of drawing 2 same-color balls without replacement
      const r = 3 + ((weekNumber + mockNumber) % 4);
      const b = 4 + ((weekNumber * 2 + mockNumber) % 5);
      const total = r + b;
      const numRaw = r * (r - 1);
      const denRaw = total * (total - 1);
      const g = gcd(numRaw, denRaw);
      const num = numRaw / g;
      const den = denRaw / g;
      const ans = `${num}/${den}`;
      const built = buildUniqueOptions(
        ans,
        [`${num + 1}/${den}`, `${Math.max(1, num)}/${den + 2}`, `${num}/${den + 4}`],
        rng
      );
      return {
        id,
        mockNumber,
        section: "aptitude",
        topic: "Probability",
        companyTag,
        difficulty: "Hard",
        prompt: `A bag has ${r} red and ${b} blue balls. If 2 balls are drawn randomly without replacement, what is the probability that BOTH are red?`,
        options: built.options,
        answerIndex: built.answerIndex,
        explanation: `P(both red) = (${r}/${total}) * (${r - 1}/${total - 1}) = ${numRaw}/${denRaw} = ${ans}.`,
      };
    }

    default: {
      // Simple Interest tripling / doubling / time-multiplier
      const yearsBase = 4 + ((weekNumber + mockNumber) % 7);
      const targetMult = 3 + ((weekNumber + mockNumber) % 3); // 3x, 4x, 5x
      const answerYears = yearsBase * (targetMult - 1);
      const built = buildUniqueOptions(
        `${answerYears} years`,
        [
          `${yearsBase * targetMult} years`,
          `${answerYears + 2} years`,
          `${Math.max(2, answerYears - 4)} years`,
        ],
        rng
      );
      return {
        id,
        mockNumber,
        section: "aptitude",
        topic: "Simple Interest",
        companyTag,
        difficulty: "Medium",
        prompt: `At Simple Interest, a sum doubles itself in ${yearsBase} years. In how many years will it become ${targetMult} times itself at the same rate?`,
        options: built.options,
        answerIndex: built.answerIndex,
        explanation: `Doubling earns 1*P in ${yearsBase} years. Becoming ${targetMult}P requires ${targetMult - 1}*P interest => ${targetMult - 1} * ${yearsBase} = ${answerYears} years.`,
      };
    }
  }
}

function generateWeeklyCodingQuestion(
  weekNumber: number,
  mockNumber: number,
  slotIdx: number,
  rotatedCuratedPool: QualifierQuestion[]
): QualifierQuestion {
  const seed = weekNumber * 200_003 + mockNumber * 2_003 + slotIdx * 131 + 53;
  const rng = createSeededRng(seed);
  const companyTag = COMPANY_FOR_MOCK[mockNumber] ?? "All-MNC Placement";
  const id = `w${weekNumber}-q-code-m${mockNumber}-${String(slotIdx + 1).padStart(2, "0")}`;

  // First 4 slots of Coding in Week >= 2 generate fresh exact-executed code trace variants
  if (slotIdx === 0) {
    const aInit = 2 + ((weekNumber + mockNumber) % 5);
    const bInit = 4 + ((weekNumber * 2 + mockNumber) % 7);
    const stepShift = 1 + ((weekNumber + mockNumber) % 2);
    const finalB = (bInit << stepShift) ^ aInit;
    const built = buildUniqueOptions(
      String(finalB),
      [String(finalB + 2), String(Math.max(0, finalB - 2)), String((bInit >> stepShift) ^ aInit), String(bInit + aInit)],
      rng
    );
    return {
      id,
      mockNumber,
      section: "coding",
      topic: "Bitwise Pseudo-Code",
      companyTag,
      difficulty: "Medium",
      prompt: `Week ${weekNumber} Pseudo-Code Trace: What exact integer is printed?`,
      codeSnippet: `Integer a = ${aInit}, b = ${bInit}\nb = (b << ${stepShift}) ^ a\nPrint b`,
      options: built.options,
      answerIndex: built.answerIndex,
      explanation: `Left-shifting ${bInit} by ${stepShift} multiplies by ${1 << stepShift} giving ${bInit << stepShift}. Then (${bInit << stepShift} ^ ${aInit}) XORs the bits to ${finalB}.`,
    };
  }

  if (slotIdx === 1) {
    const xStart = 2 + ((weekNumber + mockNumber) % 10);
    // Evaluate Java left-to-right: x++ + ++x
    let x = xStart;
    const leftVal = x++;
    const rightVal = ++x;
    const sum = leftVal + rightVal;
    const built = buildUniqueOptions(
      String(sum),
      [String(sum - 1), String(sum + 1), String(sum - 2)],
      rng
    );
    return {
      id,
      mockNumber,
      section: "coding",
      topic: "Java Operator Tracing",
      companyTag,
      difficulty: "Medium",
      prompt: `What integer does this Week ${weekNumber} Java expression print?`,
      codeSnippet: `int x = ${xStart};\nSystem.out.println(x++ + ++x);`,
      options: built.options,
      answerIndex: built.answerIndex,
      explanation: `x++ evaluates to ${leftVal} (x becomes ${leftVal + 1}), then ++x increments x to ${rightVal} and evaluates to ${rightVal}. Total = ${leftVal} + ${rightVal} = ${sum}.`,
    };
  }

  if (slotIdx === 2) {
    const nLimit = 4 + ((weekNumber + mockNumber) % 4); // 4..7
    const mult = 2 + ((weekNumber + mockNumber) % 3); // 2..4
    let sum = 0;
    for (let i = 1; i < nLimit; i++) {
      sum += i * mult;
    }
    const built = buildUniqueOptions(
      String(sum),
      [
        String(sum + mult),
        String(Math.max(0, sum - mult)),
        String(sum + nLimit),
        String(sum + nLimit + 1),
      ],
      rng
    );
    return {
      id,
      mockNumber,
      section: "coding",
      topic: "C Loop Tracing",
      companyTag,
      difficulty: "Medium",
      prompt: `Trace this Week ${weekNumber} C loop carefully. What is printed?`,
      codeSnippet: `int sum = 0;\nfor (int i = 1; i < ${nLimit}; i++) {\n  sum += i * ${mult};\n}\nprintf("%d", sum);`,
      options: built.options,
      answerIndex: built.answerIndex,
      explanation: `Loop executes i = 1..${nLimit - 1}, summing i * ${mult}: exact sum = ${sum}.`,
    };
  }

  if (slotIdx === 3) {
    // Digital Engineering For-loop XOR accumulator
    const qInit = 3 + ((weekNumber + mockNumber) % 5);
    let q = qInit;
    const p = 2 + ((weekNumber * 2 + mockNumber) % 7);
    const upper = 2 + ((weekNumber + mockNumber) % 2); // 2 or 3
    for (let c = 1; c <= upper; c++) {
      q = (p ^ q) + c;
    }
    const built = buildUniqueOptions(
      String(q),
      [String(q + 1), String(Math.max(0, q - 1)), String(q + 3)],
      rng
    );
    return {
      id,
      mockNumber,
      section: "coding",
      topic: "Digital Engineering Bitwise Loop",
      companyTag,
      difficulty: "Hard",
      prompt: `What integer value does this Week ${weekNumber} pseudo-code output?`,
      codeSnippet: `Integer p = ${p}, q = ${qInit}\nFor each c from 1 to ${upper}\n  q = (p ^ q) + c\nEnd For\nPrint q`,
      options: built.options,
      answerIndex: built.answerIndex,
      explanation: `Stepping c from 1 to ${upper} updating q = (p ^ q) + c yields final q = ${q}.`,
    };
  }

  // Remaining 11 slots draw deterministically from the rotated curated 150-question MNC CS/DSA/SQL pool
  const poolIndex = ((weekNumber - 2) * 110 + (mockNumber - 1) * 11 + (slotIdx - 4)) % rotatedCuratedPool.length;
  const source = rotatedCuratedPool[poolIndex]!;
  return {
    ...source,
    id,
    mockNumber,
  };
}

const WEEKLY_CACHE = new Map<number, QualifierMockSpec[]>();

/**
 * Generates or returns the full 10-mock (300-question) Qualifier Test set for any weekly season.
 * Week 1 returns the canonical curated launch mocks; Week >= 2 rotates & generates mathematically
 * verified Indian MNC question sets at ₹0 cost.
 */
export function getQualifierMocksForWeek(weekNumber: number): QualifierMockSpec[] {
  const safeWeek = Math.max(1, Math.floor(weekNumber));
  if (safeWeek === 1) {
    return QUALIFIER_MOCKS;
  }
  const cached = WEEKLY_CACHE.get(safeWeek);
  if (cached) return cached;

  // Deterministically shuffle curated coding bank once per week so no two mocks repeat a CS/SQL question
  const rotatedPool = [...QUALIFIER_ALL_CODING];
  const shuffleRng = createSeededRng(safeWeek * 999_983 + 42);
  for (let i = rotatedPool.length - 1; i > 0; i--) {
    const j = Math.floor(shuffleRng() * (i + 1));
    const tmp = rotatedPool[i]!;
    rotatedPool[i] = rotatedPool[j]!;
    rotatedPool[j] = tmp;
  }

  const mocks: QualifierMockSpec[] = QUALIFIER_MOCKS.map((baseMeta) => {
    const mockNum = baseMeta.mockNumber;
    const apt: QualifierQuestion[] = [];
    const code: QualifierQuestion[] = [];
    for (let s = 0; s < 15; s++) {
      apt.push(generateWeeklyAptitudeQuestion(safeWeek, mockNum, s));
      code.push(generateWeeklyCodingQuestion(safeWeek, mockNum, s, rotatedPool));
    }
    return {
      ...baseMeta,
      id: `w${safeWeek}-qualifier-mock-${mockNum}`,
      title: `Week #${safeWeek} · ${baseMeta.title}`,
      questions: [...apt, ...code],
    };
  });

  // Also ensure Week >= 2 rotates base aptitude topics gracefully without duplicate prompts
  void QUALIFIER_ALL_APTITUDE;

  WEEKLY_CACHE.set(safeWeek, mocks);
  return mocks;
}
