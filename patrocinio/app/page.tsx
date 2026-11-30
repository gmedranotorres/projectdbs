import Employers from "@/components/Employers";
import Explorer from "@/components/Explorer";
import { UserButton } from "@clerk/nextjs";
import Ocean from "@/components/Ocean";
import { AccountCorner, MyJobs, SavedJobsProvider } from "@/components/SavedJobs";
import { FAMILIES } from "@/lib/families";
import { buildPage } from "@/lib/results";

const WAVE = "M0 60 Q150 15 300 60 T600 60 T900 60 T1200 60 T1500 60 T1800 60 T2100 60 T2400 60 V120 H0 Z";

// Rebuilt at most hourly, and right after each daily refresh (revalidatePath in app/api/refresh).
export const revalidate = 3600;

export default async function Home() {
  const { jobs, hiring, allEmployers, stats } = await buildPage();

  return (
    <SavedJobsProvider>
      <header className="hero">
        <Ocean />
        <div className="rays" aria-hidden="true" />
        <div className="relative mx-auto max-w-3xl px-4">
          <AccountCorner>
            <UserButton />
          </AccountCorner>
          <p className="mb-3 pt-12 sm:pt-0 text-[0.9375rem] text-hero-muted">
            Data jobs · Chicago, IL <span className="text-aqua">· other fields and cities coming soon</span>
          </p>
          <h1 className="font-display text-[clamp(2.75rem,2rem+4vw,4.25rem)] leading-[1.05] tracking-[-0.02em]">Patrocinio</h1>
          <p className="mt-5 max-w-2xl text-xl leading-snug">
            Find data jobs at employers that file visas for international workers, before you apply.
          </p>
        </div>
        <svg className="wave" viewBox="0 0 2400 120" preserveAspectRatio="none" aria-hidden="true"><path d={WAVE} /></svg>
        <svg className="wave two" viewBox="0 0 2400 120" preserveAspectRatio="none" aria-hidden="true"><path d={WAVE} /></svg>
      </header>

      <main className="mx-auto max-w-3xl px-4 pb-20">
        <Explorer jobs={jobs} hiring={hiring} stats={stats} myJobs={<MyJobs />} />

        <section aria-labelledby="employers" className="mt-14">
          <h2 id="employers" className="font-display text-3xl text-accent">All sponsoring employers</h2>
          <p className="mt-1 text-muted">Every employer that filed for a data role in Chicago, with or without open jobs we can see.</p>
          <Employers employers={allEmployers} />
        </section>

        <section aria-labelledby="about" className="mt-14">
          <h2 id="about" className="font-display text-3xl text-accent">About the data</h2>

          <h3 className="mt-5 font-semibold">What counts as a data job</h3>
          <p className="mt-1 text-muted">
            A job or filing counts when its title names data work. Each one belongs to one role:
          </p>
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

          <h3 className="mt-6 font-semibold">Where it comes from</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-muted marker:text-accent">
            <li>
              <strong className="font-semibold text-ink">Visa filings:</strong> US Department of Labor, LCA disclosure data,
              FY2025 (Oct 2024 – Sep 2025). Certified filings with a main worksite in Chicago, IL.
            </li>
            <li>
              <strong className="font-semibold text-ink">Open jobs:</strong> each employer’s own job board on Greenhouse, Lever or
              Ashby, found from the employer’s name and checked against the company name the board reports. {stats.boardsFound} boards
              found for {stats.employers} employers, rechecked every day: jobs that disappear are marked closed.
            </li>
          </ul>
        </section>

        <footer className="mt-12 border-t border-line pt-4 text-[0.9375rem] text-muted">
          Not legal advice. Built for international students in MPCS 51238, Autumn 2026.
        </footer>
      </main>
    </SavedJobsProvider>
  );
}
