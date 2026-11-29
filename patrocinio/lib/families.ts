// What counts as a data job, by role family. One set of rules for both sides:
// job posts (from job boards) and visa filings (from the DOL).
//
// v1 matched loose words ("analyst", "AI", "quantitative"), so the page showed
// Collections Analyst and Investment Banking Analyst as data jobs. A title now
// has to name the work itself ("data analyst", "data engineer", "machine
// learning engineer"…) to get a family, or it's left out. Examples from the
// real data are in lib/families.test.ts.

import { cleanSocCode } from "./normalize.ts";

export const FAMILIES = {
  "data-science": {
    label: "Data Science",
    includes: "data scientists, statisticians, decision and research scientists",
  },
  analytics: {
    label: "Analytics & BI",
    includes: "data analysts, business intelligence, analytics roles",
  },
  "data-engineering": {
    label: "Data Engineering",
    includes: "data engineers, data and analytics engineers, data architects, data warehousing",
  },
  "ml-ai": {
    label: "ML & AI Engineering",
    includes: "machine learning engineers, AI engineers, applied scientists",
  },
  quant: {
    label: "Quantitative Research",
    includes: "quantitative researchers, developers, analysts and traders (mostly trading firms)",
  },
} as const;

export type Family = keyof typeof FAMILIES;
export const FAMILY_ORDER = Object.keys(FAMILIES) as Family[];

// Titles that mention data or AI but aren't the work itself.
const NOT_DATA_WORK =
  /product manager|program manager|project manager|\bsales\b|seller|customer success|client success|partner marketing|marketing lead|enablement|forward deployed|solutions architect|full stack|recruit|investment banking|compliance|collections|\bkyc\b|\bcdd\b/i;

// Checked in this order; the first that matches wins.
const RULES: [Family, RegExp][] = [
  ["quant", /\bquant(itative)?\b.*\b(research|researcher|developer|analyst|strategist|trader)\b/i],
  ["data-engineering", /\bdata (and |& )?(ai )?engineer|\banalytics engineer|\bdata architect|data warehous|\bETL\b|data platform engineer|software engineer\W+data engineering/i],
  ["ml-ai", /machine learning|\bML\b|\bAI\/ML\b|deep learning|computer vision|\bNLP\b|applied scientist|\bAI (engineer|architect|researcher)|\bengineer\b.*\bAI\b|\bAI\b.*\bengineer\b/i],
  ["data-science", /data scien|statistic|decision scien|research scientist/i],
  ["analytics", /\bdata analy|analytics|business intelligence|\bBI (analyst|engineer|developer|manager)|insights analyst|reporting analyst/i],
];

// Titles that name the work outright, even next to words like "Sales"
// ("AMER Data Analyst - Sales Strategy and Operations").
const NAMES_THE_WORK = /\bdata (scien|analy|engineer)|machine learning engineer/i;

export function familyOfTitle(title: string): Family | null {
  if (NOT_DATA_WORK.test(title) && !NAMES_THE_WORK.test(title)) return null;
  for (const [family, rule] of RULES) if (rule.test(title)) return family;
  return null;
}

// When a filing's title doesn't say, the occupation code the employer chose does.
const SOC_FAMILIES: Record<string, Family> = {
  "15-2051": "data-science", // Data Scientists (15-2051.01 is Business Intelligence Analysts, below)
  "15-2041": "data-science", // Statisticians
  "15-2031": "analytics",    // Operations Research Analysts
  "15-1243": "data-engineering", // Database Architects, Data Warehousing Specialists
};

export function familyOfFiling(title: string, socCode: string): Family | null {
  const byTitle = familyOfTitle(title);
  if (byTitle) return byTitle;
  const soc = cleanSocCode(socCode);
  if (soc.startsWith("15-2051.01")) return "analytics";
  return SOC_FAMILIES[soc.slice(0, 7)] ?? null;
}

export type Level = "internship" | "entry" | "mid" | "senior";
export const LEVELS: Record<Level, string> = {
  internship: "Internship",
  entry: "Entry level",
  mid: "Mid level",
  senior: "Senior",
};

// From the words in a job title. A title with no level words counts as mid level.
export function levelOfTitle(title: string): Level {
  if (/\bintern(ship)?\b|\bsummer 20\d\d\b/i.test(title)) return "internship";
  if (/\b(senior|sr\.?|lead|staff|principal|director|head of|manager|vp|iii|iv)\b/i.test(title)) return "senior";
  if (/\b(junior|jr\.?|associate|graduate|new grad|entry|i)\b/i.test(title)) return "entry";
  return "mid";
}
