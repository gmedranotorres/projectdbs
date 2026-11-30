import { Database, ListChecks } from "lucide-react";
import type { Metadata } from "next";
import { FamilyChart, Stats } from "@/components/Overview";
import { FAMILIES } from "@/lib/families";
import { buildPage } from "@/lib/results";

export const metadata: Metadata = { title: "About the data" };
export const revalidate = 3600;

export default async function AboutPage() {
  const { stats } = await buildPage();
  return (
    <>
      <h1 className="font-display text-3xl text-accent sm:text-4xl">About the data</h1>

      <section aria-label="At a glance" className="mt-4 space-y-3">
        <Stats stats={stats} />
        <FamilyChart byFamily={stats.byFamily} />
      </section>

      <section aria-labelledby="counts" className="mt-10">
        <h2 id="counts" className="flex items-center gap-2 text-xl font-semibold">
          <ListChecks aria-hidden className="size-5 text-accent" /> What counts as a data job
        </h2>
        <p className="mt-1 text-muted">A job or filing counts when its title names data work. Each one belongs to one role:</p>
        <dl className="mt-3 grid gap-2 sm:grid-cols-2">
          {Object.values(FAMILIES).map((f) => (
            <div key={f.label} className="rounded-lg border border-line bg-surface px-4 py-3">
              <dt className="font-semibold">{f.label}</dt>
              <dd className="text-sm text-muted">{f.includes}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-sm text-muted">
          Titles that only mention data or AI, like product managers, sales, compliance or collections analysts, are left out.
          A filing with an unclear title (“Consultant”) still counts when the employer filed it under a data occupation code,
          such as Data Scientists (15-2051).
        </p>
      </section>

      <section aria-labelledby="sources" className="mt-10">
        <h2 id="sources" className="flex items-center gap-2 text-xl font-semibold">
          <Database aria-hidden className="size-5 text-accent" /> Where it comes from
        </h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-muted marker:text-accent">
          <li>
            <strong className="font-semibold text-ink">Visa filings:</strong> US Department of Labor, LCA disclosure data,
            FY2025 (Oct 2024 – Sep 2025). Certified filings with a main worksite in Chicago, IL.
          </li>
          <li>
            <strong className="font-semibold text-ink">Open jobs:</strong> each employer’s own job board on Greenhouse, Lever or
            Ashby, found from the employer’s name and checked against the company name the board reports. {stats.boardsFound} boards
            found for {stats.employers} employers, rechecked every morning: jobs that disappear are marked “no longer posted.”
          </li>
          <li>
            <strong className="font-semibold text-ink">Not covered yet:</strong> most large employers (Google, JPMorgan, Deloitte)
            post on their own careers sites, so they show filings but no jobs.
          </li>
        </ul>
      </section>
    </>
  );
}
