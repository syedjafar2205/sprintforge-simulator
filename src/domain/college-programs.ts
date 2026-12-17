export type CollegeProgramType = "btech" | "degree" | "both";

export interface CollegeProgramSpec {
  id: CollegeProgramType;
  label: string;
  shortLabel: string;
  durationLabel: string;
  durationYears: number;
  yearsList: string[];
  courses: string[];
  sampleCsvRows: string;
}

export const BTECH_COURSES: string[] = [
  "CSE",
  "AI & ML (CSM)",
  "Data Science (CSD)",
  "IT",
  "ECE",
  "EEE",
  "Cyber Security",
  "MECH",
  "CIVIL",
];

export const DEGREE_COURSES: string[] = [
  "BCA",
  "B.Sc Computer Science",
  "B.Com Computers",
  "B.Sc Data Science",
  "B.Sc AI & ML",
  "BBA Computers",
];

export const COLLEGE_PROGRAM_CATALOG: Record<CollegeProgramType, CollegeProgramSpec> = {
  btech: {
    id: "btech",
    label: "B.Tech / B.E. (Engineering · 4 Years)",
    shortLabel: "B.Tech · 4 Years",
    durationLabel: "4 Years (1st – 4th Year)",
    durationYears: 4,
    yearsList: ["1st Year", "2nd Year", "3rd Year", "4th Year"],
    courses: BTECH_COURSES,
    sampleCsvRows:
      "name,email,department,graduationYear\nAsha Nair,asha.nair@college.ac.in,CSE,2026\nKarthik Rao,karthik.rao@college.ac.in,AI & ML (CSM),2027\nPriya Reddy,priya.reddy@college.ac.in,EEE,2026",
  },
  degree: {
    id: "degree",
    label: "Degree College (UG · 3 Years)",
    shortLabel: "Degree · 3 Years",
    durationLabel: "3 Years (1st – 3rd Year)",
    durationYears: 3,
    yearsList: ["1st Year", "2nd Year", "3rd Year"],
    courses: DEGREE_COURSES,
    sampleCsvRows:
      "name,email,department,graduationYear\nSneha Kulkarni,sneha.k@college.ac.in,BCA,2026\nArjun Verma,arjun.v@college.ac.in,B.Sc Computer Science,2027\nDivya Sharma,divya.s@college.ac.in,B.Com Computers,2026",
  },
  both: {
    id: "both",
    label: "University / Combined (B.Tech 4-Yr + Degree 3-Yr)",
    shortLabel: "B.Tech (4Y) + Degree (3Y)",
    durationLabel: "3 & 4 Years",
    durationYears: 4,
    yearsList: ["1st Year", "2nd Year", "3rd Year", "4th Year"],
    courses: [...BTECH_COURSES.slice(0, 6), ...DEGREE_COURSES.slice(0, 4)],
    sampleCsvRows:
      "name,email,department,graduationYear\nAsha Nair,asha.nair@univ.ac.in,CSE,2026\nSneha Kulkarni,sneha.k@univ.ac.in,BCA,2026\nDivya Sharma,divya.s@univ.ac.in,B.Com Computers,2027",
  },
};

export const INSTITUTE_DESIGNATIONS: string[] = [
  "Training & Placement Officer (TPO)",
  "Principal / Director",
  "Dean — Academics / Placements",
  "HOD — CSE / IT / Computers",
  "Placement Coordinator / Faculty",
];

export function getProgramSpec(type?: CollegeProgramType | null): CollegeProgramSpec {
  if (type && type in COLLEGE_PROGRAM_CATALOG) {
    return COLLEGE_PROGRAM_CATALOG[type];
  }
  return COLLEGE_PROGRAM_CATALOG.btech;
}
