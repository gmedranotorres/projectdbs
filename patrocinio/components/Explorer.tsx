"use client";

// The Jobs tab: filters and the job list. A role can arrive in the address
// (/?role=quant, from the chart on About the data), and a job to save after
// signing in (/?save=<job id>, handled by SavedJobsProvider).

import {
  ArrowDownUp, Building2, CalendarDays, ExternalLink, FileText, Layers, MapPin, Search, ShieldAlert, Signal, X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { SaveControl } from "@/components/SavedJobs";
import { FAMILIES, FAMILY_ORDER, LEVELS, type Family, type Level } from "@/lib/families";
import type { Employer, JobRow, PageData } from "@/lib/results";

type Sort = "newest" | "filings";
const PAGE = 20;
const SERVICE_NAMES: Record<string, string> = { greenhouse: "Greenhouse", lever: "Lever", ashby: "Ashby" };

const fmtMonth = (iso: string) =>
  new Date(iso + "T12:00:00").toLocaleDateString("en-US", { month: "short", year: "numeric" });
const fmtDay = (iso: string) =>
  iso ? new Date(iso + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "";
// Job links come from third-party job boards: only link to https pages.
const safeUrl = (u: string) => (/^https:\/\//i.test(u) ? u : undefined);
// "Chicago, IL; New York, NY; Remote" -> "Chicago, IL + 2 more"
function shortLocation(loc: string) {
  const parts = loc.split(/;|\|/).map((p) => p.trim()).filter(Boolean);
  const first = parts.find((p) => /chicago/i.test(p)) ?? parts[0] ?? "";
  return parts.length > 1 ? `${first} + ${parts.length - 1} more` : first;
}

export default function Explorer({ jobs, hiring, stats }: Pick<PageData, "jobs" | "hiring" | "stats">) {
  const [family, setFamily] = useState<Family | "all">("all");
  const [level, setLevel] = useState<Level | "all">("all");
  const [sort, setSort] = useState<Sort>("newest");
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(PAGE);

  // A role picked on the chart (About the data) arrives as ?role=…
  useEffect(() => {
    const role = new URLSearchParams(window.location.search).get("role");
    if (role && (FAMILY_ORDER as string[]).includes(role)) setFamily(role as Family);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = jobs.filter(
      (j) =>
        (family === "all" || j.family === family) &&
        (level === "all" || j.level === level) &&
        (!q || j.title.toLowerCase().includes(q) || hiring[j.employerKey].name.toLowerCase().includes(q)),
    );
    if (sort === "filings") {
      return [...list].sort((a, b) => hiring[b.employerKey].filings - hiring[a.employerKey].filings || b.published.localeCompare(a.published));
    }
    return list;
  }, [jobs, hiring, family, level, sort, query]);

  const pick = (f: Family | "all") => { setFamily(f); setShown(PAGE); };
  const clearAll = () => { setFamily("all"); setLevel("all"); setQuery(""); setShown(PAGE); };
  const filtersOn = family !== "all" || level !== "all" || query !== "";

  return (
    <>
      <h1 className="font-display text-3xl text-accent sm:text-4xl">Open data jobs</h1>
      <p className="mt-1 text-muted">
        {stats.openJobs} jobs at {stats.employersHiring} Chicago employers that filed for visas.{" "}
        {stats.jobsCheckedAt && (
          <>
            Checked {new Date(stats.jobsCheckedAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Chicago" })}
            {stats.closedThisWeek > 0 && <> · {stats.closedThisWeek} closed this week</>}.
          </>
        )}
      </p>

      <aside className="callout mt-4 flex gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-sm sm:px-5">
        <ShieldAlert aria-hidden className="mt-0.5 size-5 shrink-0 text-accent" />
        <p>
          <strong>A filing doesn’t promise they’ll sponsor you.</strong>{" "}
          <span className="text-muted">It shows the employer planned to hire someone on a visa for this kind of role. Ask the recruiter, too.</span>
        </p>
      </aside>

      <div className="mt-5 space-y-4 rounded-xl border border-line bg-surface p-4 sm:p-5">
        <Chips
          icon={<Layers aria-hidden className="size-4" />}
          label="Role"
          options={[["all", "All roles"], ...FAMILY_ORDER.map((k) => [k, FAMILIES[k].label] as [string, string])]}
          value={family}
          onChange={(v) => pick(v as Family | "all")}
        />
        <Chips
          icon={<Signal aria-hidden className="size-4" />}
          label="Level"
          options={[["all", "All levels"], ...(Object.entries(LEVELS) as [string, string][])]}
          value={level}
          onChange={(v) => { setLevel(v as Level | "all"); setShown(PAGE); }}
        />
        <div className="flex flex-wrap items-end gap-3">
          <label className="min-w-[14rem] flex-1 text-sm">
            <span className="text-muted">Search</span>
            <span className="relative mt-1 block">
              <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
              <input
                type="search"
                value={query}
                onChange={(e) => { setQuery(e.target.value); setShown(PAGE); }}
                placeholder="A job title or employer"
                className="block w-full rounded-lg border border-line bg-page py-2 pl-9 pr-3 text-base placeholder:text-muted"
              />
            </span>
          </label>
          <label className="text-sm">
            <span className="flex items-center gap-1 text-muted"><ArrowDownUp aria-hidden className="size-3.5" /> Sort by</span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
              className="mt-1 block rounded-lg border border-line bg-page px-3 py-2 text-base"
            >
              <option value="newest">Newest first</option>
              <option value="filings">Most visa filings</option>
            </select>
          </label>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2" aria-live="polite">
        <p className="font-semibold">
          {filtered.length} {filtered.length === 1 ? "job" : "jobs"}
          {family !== "all" && <span className="font-normal text-muted"> · {FAMILIES[family].label}</span>}
          {level !== "all" && <span className="font-normal text-muted"> · {LEVELS[level]}</span>}
        </p>
        {filtersOn && (
          <button onClick={clearAll} className="flex items-center gap-1 text-sm underline">
            <X aria-hidden className="size-4" /> Clear filters
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="mt-3 rounded-xl border border-line bg-surface px-5 py-6 text-center">
          <p className="font-semibold">No open jobs match these filters right now.</p>
          <p className="mt-1 text-sm text-muted">Try another level or role. New jobs are checked every morning.</p>
          <button onClick={clearAll} className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full border border-accent px-5 font-semibold text-accent hover:bg-accent-soft">
            <X aria-hidden className="size-4" /> Clear filters
          </button>
        </div>
      ) : (
        <ol className="mt-3 space-y-3">
          {filtered.slice(0, shown).map((j) => (
            <JobCard key={j.id} job={j} employer={hiring[j.employerKey]} family={family} />
          ))}
        </ol>
      )}

      {shown < filtered.length && (
        <button
          onClick={() => setShown(shown + PAGE)}
          className="mt-5 min-h-11 w-full rounded-full border border-accent bg-surface py-3 font-semibold text-accent hover:bg-accent-soft"
        >
          Show more jobs ({filtered.length - shown} left)
        </button>
      )}
    </>
  );
}

function Chips({
  icon, label, options, value, onChange,
}: {
  icon: React.ReactNode; label: string; options: [string, string][]; value: string; onChange: (v: string) => void;
}) {
  return (
    <fieldset>
      <legend className="flex items-center gap-1 text-sm text-muted">{icon} {label}</legend>
      <div className="mt-1 flex flex-wrap gap-2">
        {options.map(([v, text]) => (
          <button
            key={v}
            type="button"
            aria-pressed={value === v}
            onClick={() => onChange(v)}
            className={`min-h-9 rounded-full border px-3 text-sm ${
              value === v ? "border-accent bg-accent font-semibold text-white" : "border-line bg-surface hover:border-accent"
            }`}
          >
            {text}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function JobCard({ job, employer, family }: { job: JobRow; employer: Employer; family: Family | "all" }) {
  const [service, slug] = job.board.split(":");
  const sameFamily = employer.byFamily[job.family] ?? 0;
  return (
    <li className="rounded-xl border border-line bg-surface p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <h2 className="min-w-0 flex-1 text-lg font-semibold leading-snug">
          <a href={safeUrl(job.url)} target="_blank" rel="noopener noreferrer" className="group underline decoration-line underline-offset-4 hover:decoration-accent">
            {job.title}
            <ExternalLink aria-label="(opens the job post)" className="ml-1 inline size-4 align-[-2px] text-muted group-hover:text-accent" />
          </a>
        </h2>
        <div className="shrink-0">
          <SaveControl jobId={job.id} title={job.title} />
        </div>
      </div>
      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span className="flex items-center gap-1 text-ink"><Building2 aria-hidden className="size-4 text-muted" />{employer.name}</span>
        <span className="flex items-center gap-1 text-muted"><MapPin aria-hidden className="size-4" />{shortLocation(job.location)}</span>
        {job.published && <span className="flex items-center gap-1 text-muted"><CalendarDays aria-hidden className="size-4" />{fmtDay(job.published)}</span>}
      </p>
      <div className="mt-2 flex flex-wrap gap-2 text-xs">
        <span className={`rounded-full border px-2 py-0.5 ${family === job.family ? "border-accent" : "border-line"}`}>{FAMILIES[job.family].label}</span>
        <span className="rounded-full border border-line px-2 py-0.5">{LEVELS[job.level]}</span>
        {job.isNew && <span className="rounded-full bg-accent-soft px-2 py-0.5 font-semibold text-accent">New</span>}
      </div>

      <details className="mt-3 rounded-lg bg-page px-3 py-2 text-sm">
        <summary className="cursor-pointer">
          <FileText aria-hidden className="mr-1 inline size-4 align-[-3px] text-accent" />
          <strong className="text-accent">{employer.filings} visa {employer.filings === 1 ? "filing" : "filings"}</strong> for data roles
          {sameFamily > 0 && sameFamily !== employer.filings && <>, {sameFamily} in {FAMILIES[job.family].label}</>}
          <span className="text-muted"> · latest {fmtMonth(employer.latest)}</span>
        </summary>
        <table className="mt-2 w-full text-left">
          <thead className="text-muted">
            <tr>
              <th className="py-1 pr-2 font-normal">Job title on the filing</th>
              <th className="py-1 pr-2 font-normal">Wage level</th>
              <th className="py-1 font-normal">Decided</th>
            </tr>
          </thead>
          <tbody>
            {employer.recent.map((f, i) => (
              <tr key={i} className="border-t border-line">
                <td className="py-1 pr-2">{f.jobTitle}</td>
                <td className="py-1 pr-2">{f.wageLevel || "—"}</td>
                <td className="whitespace-nowrap py-1">{fmtDay(f.date)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {employer.filings > employer.recent.length && (
          <p className="mt-1 text-muted">Showing the {employer.recent.length} newest of {employer.filings}.</p>
        )}
        <p className="mt-2 text-xs text-muted">
          Job found on {employer.name}’s {SERVICE_NAMES[service] ?? service} job board “{slug}”.
          {job.guessedBoard && " The board was found from the first word of the employer’s name and confirmed by its company name."}
        </p>
      </details>
    </li>
  );
}
