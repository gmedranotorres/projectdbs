"use client";

// The overview (numbers + chart) and the job list share one set of filters:
// clicking a bar in the chart picks that role family in the list.

import { useMemo, useState, type ReactNode } from "react";
import { SaveControl } from "@/components/SavedJobs";
import { FAMILIES, LEVELS, type Family, type Level } from "@/lib/families";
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

export default function Explorer({ jobs, hiring, stats, myJobs }: Pick<PageData, "jobs" | "hiring" | "stats"> & { myJobs: ReactNode }) {
  const [family, setFamily] = useState<Family | "all">("all");
  const [level, setLevel] = useState<Level | "all">("all");
  const [sort, setSort] = useState<Sort>("newest");
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(PAGE);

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
      <section aria-labelledby="overview" className="mt-10">
        <h2 id="overview" className="font-display text-3xl text-accent">At a glance</h2>
        <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-3">
          <Stat value={stats.openJobs} label="open data jobs" note={`at ${stats.employersHiring} employers`} />
          <Stat value={stats.employers} label="employers filed visas" note="for data roles" />
          <Stat value={stats.filings} label="visa filings" note="Oct 2024 – Sep 2025" />
        </div>
        <FamilyChart byFamily={stats.byFamily} selected={family} onPick={pick} />
      </section>

      <aside className="callout mt-6 rounded-xl border border-line bg-surface px-5 py-4">
        <strong>A filing doesn’t promise they’ll sponsor you.</strong>{" "}
        <span className="text-muted">It shows the employer planned to hire someone on a visa for this kind of role. Ask the recruiter, too.</span>
      </aside>

      {myJobs}

      <section aria-labelledby="jobs" className="mt-12">
        <h2 id="jobs" className="font-display text-3xl text-accent">Open jobs</h2>
        <p className="mt-1 text-muted">
          At employers that filed for visas.{" "}
          {stats.jobsCheckedAt ? (
            <>
              Checked {new Date(stats.jobsCheckedAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Chicago" })}
              {stats.closedThisWeek > 0 && <> · {stats.closedThisWeek} closed this week</>}.
            </>
          ) : (
            "Not checked yet."
          )}
        </p>

        <div className="mt-5 space-y-4 rounded-xl border border-line bg-surface p-4 sm:p-5">
          <Chips
            label="Role"
            options={[["all", "All roles"], ...Object.entries(FAMILIES).map(([k, v]) => [k, v.label] as [string, string])]}
            value={family}
            onChange={(v) => pick(v as Family | "all")}
          />
          <Chips
            label="Level"
            options={[["all", "All levels"], ...(Object.entries(LEVELS) as [string, string][])]}
            value={level}
            onChange={(v) => { setLevel(v as Level | "all"); setShown(PAGE); }}
          />
          <div className="flex flex-wrap items-end gap-3">
            <label className="min-w-[14rem] flex-1 text-sm">
              <span className="text-muted">Search</span>
              <input
                type="search"
                value={query}
                onChange={(e) => { setQuery(e.target.value); setShown(PAGE); }}
                placeholder="A job title or employer, e.g. data engineer"
                className="mt-1 block w-full rounded-lg border border-line bg-page px-3 py-2 text-base placeholder:text-muted"
              />
            </label>
            <label className="text-sm">
              <span className="text-muted">Sort by</span>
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
          {filtersOn && <button onClick={clearAll} className="text-sm underline">Clear filters</button>}
        </div>

        {filtered.length === 0 ? (
          <div className="mt-3 rounded-xl border border-line bg-surface px-5 py-6 text-center">
            <p className="font-semibold">No open jobs match these filters right now.</p>
            <p className="mt-1 text-sm text-muted">Try another level, or see every employer that filed for visas below.</p>
            <button onClick={clearAll} className="mt-3 min-h-11 rounded-full border border-accent px-5 font-semibold text-accent hover:bg-accent-soft">Clear filters</button>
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
      </section>
    </>
  );
}

function Stat({ value, label, note }: { value: number; label: string; note: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface px-3 py-3 sm:px-5 sm:py-4">
      <p className="text-2xl font-semibold tabular-nums sm:text-4xl">{value.toLocaleString()}</p>
      <p className="mt-1 text-sm leading-snug sm:text-base">{label}</p>
      <p className="hidden text-sm text-muted sm:block">{note}</p>
    </div>
  );
}

// Ranked horizontal bars, one hue. Each bar is a button that filters the job list.
function FamilyChart({
  byFamily, selected, onPick,
}: {
  byFamily: PageData["stats"]["byFamily"]; selected: Family | "all"; onPick: (f: Family | "all") => void;
}) {
  const rows = [...byFamily].sort((a, b) => b.openJobs - a.openJobs);
  const max = Math.max(1, ...rows.map((r) => r.openJobs));
  return (
    <figure className="mt-4 rounded-xl border border-line bg-surface px-5 py-4">
      <figcaption className="font-semibold">Open jobs by role</figcaption>
      <p className="text-sm text-muted">Pick a role to see its jobs.</p>
      <ul className="mt-3 space-y-1">
        {rows.map((r) => {
          const on = selected === r.family;
          const tip = `${FAMILIES[r.family].label}: ${r.openJobs} open ${r.openJobs === 1 ? "job" : "jobs"}, ${r.filings.toLocaleString()} visa filings`;
          return (
            <li key={r.family}>
              <button
                type="button"
                onClick={() => onPick(on ? "all" : r.family)}
                aria-pressed={on}
                aria-label={tip}
                title={tip}
                className={`group grid w-full grid-cols-[minmax(8.5rem,11rem)_1fr] items-center gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-accent-soft/60 ${on ? "bg-accent-soft" : ""}`}
              >
                <span className={`text-sm ${on ? "font-semibold" : ""}`}>{FAMILIES[r.family].label}</span>
                <span className="flex items-center gap-2">
                  <span
                    className="block h-4 rounded-r-[4px] bg-accent transition-opacity group-hover:opacity-100"
                    style={{ width: `${(r.openJobs / max) * 85}%`, minWidth: r.openJobs ? 4 : 0, opacity: selected === "all" || on ? 1 : 0.45 }}
                  />
                  <span className="text-sm tabular-nums">{r.openJobs}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-xs text-muted">
        Visa filings by role, Oct 2024 – Sep 2025:{" "}
        {rows.map((r) => `${FAMILIES[r.family].label} ${r.filings.toLocaleString()}`).join(" · ")}
      </p>
    </figure>
  );
}

function Chips({
  label, options, value, onChange,
}: {
  label: string; options: [string, string][]; value: string; onChange: (v: string) => void;
}) {
  return (
    <fieldset>
      <legend className="text-sm text-muted">{label}</legend>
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
        <h3 className="min-w-0 flex-1 text-lg font-semibold leading-snug">
          <a href={safeUrl(job.url)} target="_blank" rel="noopener noreferrer" className="underline decoration-line underline-offset-4 hover:decoration-accent">
            {job.title}
          </a>
        </h3>
        <div className="shrink-0">
          <SaveControl jobId={job.id} title={job.title} />
        </div>
      </div>
      <p className="mt-1">
        {employer.name} <span className="text-muted">· {shortLocation(job.location)}{job.published && ` · ${fmtDay(job.published)}`}</span>
      </p>
      <div className="mt-2 flex flex-wrap gap-2 text-xs">
        <span className={`rounded-full border px-2 py-0.5 ${family === job.family ? "border-accent" : "border-line"}`}>{FAMILIES[job.family].label}</span>
        <span className="rounded-full border border-line px-2 py-0.5">{LEVELS[job.level]}</span>
        {job.isNew && <span className="rounded-full bg-accent-soft px-2 py-0.5 font-semibold text-accent">New</span>}
      </div>

      <details className="mt-3 rounded-lg bg-page px-3 py-2 text-sm">
        <summary className="cursor-pointer">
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
          {job.guessedBoard && " That board was found from the first word of the employer’s name, so check it’s the same company."}
        </p>
      </details>
    </li>
  );
}
