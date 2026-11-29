// Joins the filings (data/employers.json) with the open jobs found on each
// employer's job board (data/jobs.json), and labels every job with its role
// family and level (lib/families.ts).

import data from "../data/employers.json";
import { FAMILY_ORDER, familyOfTitle, levelOfTitle, type Family, type Level } from "./families.ts";
import { jobsData } from "./jobs.ts";

export type Filing = { jobTitle: string; socTitle: string; date: string; wageLevel: string; positions: number; family: Family };
export type Employer = {
  key: string; name: string; filings: number; latest: string; topTitles: string[];
  byFamily: Partial<Record<Family, number>>; recent: Filing[];
};

export type JobRow = {
  id: string;
  title: string;
  url: string;
  location: string;
  published: string;
  family: Family;
  level: Level;
  board: string;
  guessedBoard: boolean; // board found from the first word of the employer's name
  employerKey: string;
};

export type EmployerRow = Employer & { openJobs: number };

export const dataset = data as {
  source: string; city: string; field: string; builtAt: string; filingsCounted: number; employers: Employer[];
};

export function buildPage() {
  const employers = new Map(dataset.employers.map((e) => [e.key, e]));

  const jobs: JobRow[] = [];
  for (const j of jobsData.jobs) {
    const family = familyOfTitle(j.title);
    if (!family || !employers.has(j.employerKey)) continue;
    jobs.push({
      id: j.id, title: j.title.trim(), url: j.url, location: j.location, published: j.published,
      family, level: levelOfTitle(j.title), board: j.board, guessedBoard: j.kind === "prefix",
      employerKey: j.employerKey,
    });
  }
  jobs.sort((a, b) => b.published.localeCompare(a.published));

  const openByEmployer = new Map<string, number>();
  for (const j of jobs) openByEmployer.set(j.employerKey, (openByEmployer.get(j.employerKey) ?? 0) + 1);

  // Only employers with open jobs travel with the job list; the full list is lighter.
  const hiring = Object.fromEntries(
    [...openByEmployer.keys()].map((k) => [k, employers.get(k)!]),
  ) as Record<string, Employer>;

  const allEmployers: EmployerRow[] = dataset.employers
    .map((e) => ({ ...e, recent: [], openJobs: openByEmployer.get(e.key) ?? 0 }))
    .sort((a, b) => b.openJobs - a.openJobs || b.filings - a.filings);

  const byFamily = FAMILY_ORDER.map((family) => ({
    family,
    openJobs: jobs.filter((j) => j.family === family).length,
    filings: dataset.employers.reduce((n, e) => n + (e.byFamily[family] ?? 0), 0),
  }));

  return {
    jobs,
    hiring,
    allEmployers,
    stats: {
      openJobs: jobs.length,
      employersHiring: openByEmployer.size,
      employers: dataset.employers.length,
      filings: dataset.filingsCounted,
      boardsFound: jobsData.boards.length,
      jobsCheckedAt: jobsData.savedAt,
      byFamily,
    },
  };
}

export type PageData = ReturnType<typeof buildPage>;
