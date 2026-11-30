"use client";

// The Employers tab: every employer that filed for visas for data roles,
// including the ones whose jobs we can't see yet.

import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { FAMILIES, FAMILY_ORDER } from "@/lib/families";
import type { EmployerRow } from "@/lib/results";

const PAGE = 25;
const fmtMonth = (iso: string) =>
  new Date(iso + "T12:00:00").toLocaleDateString("en-US", { month: "short", year: "numeric" });

export default function Employers({ employers }: { employers: EmployerRow[] }) {
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(PAGE);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? employers.filter((e) => e.name.toLowerCase().includes(q)) : employers;
  }, [employers, query]);

  return (
    <div className="mt-4 rounded-xl border border-line bg-surface p-4 sm:p-5">
      <p className="text-sm text-muted">
        Most large employers (Google, JPMorgan, Deloitte) post jobs on their own careers sites, which Patrocinio can’t read
        yet. “No jobs found” doesn’t mean they aren’t hiring.
      </p>
      <label className="relative mt-3 block text-sm">
        <span className="sr-only">Search employers</span>
        <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
        <input
          type="search"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setShown(PAGE); }}
          placeholder="Search an employer, e.g. Google"
          className="block w-full rounded-lg border border-line bg-page py-2 pl-9 pr-3 text-base placeholder:text-muted"
        />
      </label>
      {filtered.length === 0 ? (
        <p className="mt-4 text-muted">No employer by that name filed for a data role in Chicago in FY2025.</p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-muted">
              <tr>
                <th className="py-2 pr-3 font-normal">Employer</th>
                <th className="py-2 pr-3 font-normal">Visa filings</th>
                <th className="hidden py-2 pr-3 font-normal sm:table-cell">By role</th>
                <th className="py-2 font-normal">Open jobs</th>
              </tr>
            </thead>
            <tbody>
              {filtered.slice(0, shown).map((e) => (
                <tr key={e.key} className="border-t border-line align-top">
                  <td className="py-2 pr-3">{e.name}</td>
                  <td className="py-2 pr-3 tabular-nums">
                    {e.filings} <span className="text-muted">· {fmtMonth(e.latest)}</span>
                  </td>
                  <td className="hidden py-2 pr-3 text-muted sm:table-cell">
                    {FAMILY_ORDER.filter((f) => e.byFamily[f]).map((f) => `${FAMILIES[f].label} ${e.byFamily[f]}`).join(" · ")}
                  </td>
                  <td className="py-2 tabular-nums">{e.openJobs || <span className="text-muted">none found</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {shown < filtered.length && (
        <button onClick={() => setShown(shown + PAGE)} className="mt-3 text-sm underline">
          Show {Math.min(PAGE, filtered.length - shown)} more ({filtered.length - shown} left)
        </button>
      )}
    </div>
  );
}
