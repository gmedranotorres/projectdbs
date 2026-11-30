// About the data: the big numbers, and open jobs by role. Each bar links to
// the Jobs tab filtered to that role (/?role=…).

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { FAMILIES } from "@/lib/families";
import type { PageData } from "@/lib/results";

export function Stats({ stats }: { stats: PageData["stats"] }) {
  return (
    <div className="grid grid-cols-3 gap-2 sm:gap-3">
      <Stat value={stats.openJobs} label="open data jobs" note={`at ${stats.employersHiring} employers`} />
      <Stat value={stats.employers} label="employers filed visas" note="for data roles" />
      <Stat value={stats.filings} label="visa filings" note="Oct 2024 – Sep 2025" />
    </div>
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

// Ranked horizontal bars, one hue (dataviz: single series, no legend needed).
export function FamilyChart({ byFamily }: { byFamily: PageData["stats"]["byFamily"] }) {
  const rows = [...byFamily].sort((a, b) => b.openJobs - a.openJobs);
  const max = Math.max(1, ...rows.map((r) => r.openJobs));
  return (
    <figure className="rounded-xl border border-line bg-surface px-4 py-4 sm:px-5">
      <figcaption className="font-semibold">Open jobs by role</figcaption>
      <p className="text-sm text-muted">Pick a role to see its jobs.</p>
      <ul className="mt-3 space-y-1">
        {rows.map((r) => {
          const tip = `${FAMILIES[r.family].label}: ${r.openJobs} open ${r.openJobs === 1 ? "job" : "jobs"}, ${r.filings.toLocaleString()} visa filings`;
          return (
            <li key={r.family}>
              <Link
                href={`/?role=${r.family}`}
                aria-label={`${tip}. See these jobs.`}
                title={tip}
                className="group grid grid-cols-[minmax(8rem,11rem)_1fr_auto] items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-accent-soft/60"
              >
                <span className="text-sm">{FAMILIES[r.family].label}</span>
                <span className="flex items-center gap-2">
                  <span className="block h-4 rounded-r-[4px] bg-accent" style={{ width: `${(r.openJobs / max) * 85}%`, minWidth: r.openJobs ? 4 : 0 }} />
                  <span className="text-sm tabular-nums">{r.openJobs}</span>
                </span>
                <ChevronRight aria-hidden className="size-4 text-muted group-hover:text-accent" />
              </Link>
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
