// Everything the page shows, read from Supabase with the public (anon) key:
// employers and their filings, open jobs, and when jobs were last checked.

import { publicDb } from "./db.ts";
import { FAMILY_ORDER, type Family, type Level } from "./families.ts";

export type Filing = { jobTitle: string; socTitle: string; date: string; wageLevel: string; family: Family };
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
  board: string;          // "<service>:<slug>"
  guessedBoard: boolean;  // board found from the first word of the employer's name
  isNew: boolean;         // first seen in the last 3 days
  employerKey: string;
};

export type EmployerRow = Employer & { openJobs: number };

async function rows<T>(q: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  const { data, error } = await q;
  if (error) throw new Error(`Supabase: ${error.message}`);
  return (data ?? []) as T[];
}

type EmployerDb = { key: string; name: string; filings: number; latest_filing: string; by_family: Partial<Record<Family, number>>; top_titles: string[] };
type JobDb = {
  id: string; title: string; url: string; location: string; published_on: string | null; family: Family; level: Level;
  employer_key: string; first_seen_at: string; boards: { service: string; slug: string; found_by: string } | null;
};
type FilingDb = { employer_key: string; job_title: string; soc_title: string; family: Family; wage_level: string; decision_date: string };

export async function buildPage() {
  const db = publicDb();
  const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString();
  const threeDaysAgo = Date.now() - 3 * 864e5;

  const [employersDb, jobsDb, runs, closedThisWeek, boardsActive] = await Promise.all([
    rows<EmployerDb>(db.from("employers").select("key, name, filings, latest_filing, by_family, top_titles").order("filings", { ascending: false })),
    rows<JobDb>(db.from("jobs")
      .select("id, title, url, location, published_on, family, level, employer_key, first_seen_at, boards(service, slug, found_by)")
      .is("closed_at", null).not("family", "is", null)),
    rows<{ finished_at: string }>(db.from("worker_runs").select("finished_at")
      .in("kind", ["refresh", "discovery"]).not("finished_at", "is", null).order("finished_at", { ascending: false }).limit(1)),
    db.from("jobs").select("id", { count: "exact", head: true }).gte("closed_at", weekAgo),
    db.from("boards").select("id", { count: "exact", head: true }).eq("active", true),
  ]);

  // The first load (Nov 29) put every job in at once; "New" is for jobs that
  // appeared after that, in the last 3 days, so it means something.
  const firstLoad = Math.min(...jobsDb.map((j) => Date.parse(j.first_seen_at)));
  const jobs: JobRow[] = jobsDb.map((j) => ({
    id: j.id, title: j.title, url: j.url, location: j.location, published: j.published_on ?? "",
    family: j.family, level: j.level,
    board: j.boards ? `${j.boards.service}:${j.boards.slug}` : "",
    guessedBoard: j.boards?.found_by === "prefix",
    isNew: Date.parse(j.first_seen_at) > Math.max(threeDaysAgo, firstLoad + 36e5),
    employerKey: j.employer_key,
  })).sort((a, b) => b.published.localeCompare(a.published));

  const openByEmployer = new Map<string, number>();
  for (const j of jobs) openByEmployer.set(j.employerKey, (openByEmployer.get(j.employerKey) ?? 0) + 1);

  // Filings travel with the job list only for employers that are hiring; the full list is lighter.
  const hiringKeys = [...openByEmployer.keys()];
  const filingsDb = hiringKeys.length
    ? await rows<FilingDb>(db.from("filings").select("employer_key, job_title, soc_title, family, wage_level, decision_date")
        .in("employer_key", hiringKeys).order("decision_date", { ascending: false }))
    : [];
  const recentBy = new Map<string, Filing[]>();
  for (const f of filingsDb) {
    const list = recentBy.get(f.employer_key) ?? [];
    if (list.length < 10) list.push({ jobTitle: f.job_title, socTitle: f.soc_title, date: f.decision_date, wageLevel: f.wage_level, family: f.family });
    recentBy.set(f.employer_key, list);
  }

  const toEmployer = (e: EmployerDb): Employer => ({
    key: e.key, name: e.name, filings: e.filings, latest: e.latest_filing, topTitles: e.top_titles,
    byFamily: e.by_family, recent: recentBy.get(e.key) ?? [],
  });
  const hiring = Object.fromEntries(employersDb.filter((e) => openByEmployer.has(e.key)).map((e) => [e.key, toEmployer(e)])) as Record<string, Employer>;
  const allEmployers: EmployerRow[] = employersDb
    .map((e) => ({ ...toEmployer(e), recent: [], openJobs: openByEmployer.get(e.key) ?? 0 }))
    .sort((a, b) => b.openJobs - a.openJobs || b.filings - a.filings);

  const byFamily = FAMILY_ORDER.map((family) => ({
    family,
    openJobs: jobs.filter((j) => j.family === family).length,
    filings: employersDb.reduce((n, e) => n + (e.by_family[family] ?? 0), 0),
  }));

  return {
    jobs: jobs.filter((j) => hiring[j.employerKey]),
    hiring,
    allEmployers,
    stats: {
      openJobs: jobs.length,
      employersHiring: openByEmployer.size,
      employers: employersDb.length,
      filings: employersDb.reduce((n, e) => n + e.filings, 0),
      boardsFound: boardsActive.count ?? 0,
      jobsCheckedAt: runs[0]?.finished_at ?? "",
      closedThisWeek: closedThisWeek.count ?? 0,
      byFamily,
    },
  };
}

export type PageData = Awaited<ReturnType<typeof buildPage>>;
