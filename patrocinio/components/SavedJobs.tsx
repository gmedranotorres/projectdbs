"use client";

// The tracker: save a job, mark it applied, and see when a saved job is no
// longer posted. Shared state, so the Save button on a job card and the
// "My jobs" list stay in step. Reads and writes go straight to Supabase with
// the person's Clerk token; row-level security keeps each person to their own rows.

import { SignInButton, useAuth } from "@clerk/nextjs";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useSupabase } from "@/lib/supabase-browser";

export type Status = "saved" | "applied";
type SavedJob = {
  jobId: string;
  status: Status;
  updatedAt: string;
  job: { title: string; url: string; location: string; closedAt: string | null; employer: string } | null;
};
type State = { loading: boolean; error: string | null; items: SavedJob[] };

type Ctx = State & {
  signedIn: boolean;
  statusOf: (jobId: string) => Status | null;
  save: (jobId: string) => Promise<void>;
  setStatus: (jobId: string, status: Status) => Promise<void>;
  remove: (jobId: string) => Promise<void>;
  reload: () => void;
};
const SavedJobsContext = createContext<Ctx | null>(null);

type Row = {
  job_id: string; status: Status; updated_at: string;
  jobs: { title: string; url: string; location: string; closed_at: string | null; employers: { name: string } | null } | null;
};

export function SavedJobsProvider({ children }: { children: ReactNode }) {
  const { isSignedIn, isLoaded } = useAuth();
  const db = useSupabase();
  const [state, setState] = useState<State>({ loading: false, error: null, items: [] });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) { setState({ loading: false, error: null, items: [] }); return; }
    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: null }));
    db.from("saved_jobs")
      .select("job_id, status, updated_at, jobs(title, url, location, closed_at, employers(name))")
      .order("updated_at", { ascending: false })
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) { setState({ loading: false, error: "Your saved jobs couldn’t be loaded.", items: [] }); return; }
        setState({
          loading: false, error: null,
          items: ((data ?? []) as unknown as Row[]).map((r) => ({
            jobId: r.job_id, status: r.status, updatedAt: r.updated_at,
            job: r.jobs && {
              title: r.jobs.title, url: r.jobs.url, location: r.jobs.location,
              closedAt: r.jobs.closed_at, employer: r.jobs.employers?.name ?? "",
            },
          })),
        });
      });
    return () => { cancelled = true; };
  }, [db, isLoaded, isSignedIn, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  // Optimistic: change the screen first, undo it if the database says no.
  const change = useCallback(async (apply: (items: SavedJob[]) => SavedJob[], write: () => PromiseLike<{ error: unknown }>) => {
    let before: SavedJob[] = [];
    setState((s) => { before = s.items; return { ...s, error: null, items: apply(s.items) }; });
    const { error } = await write();
    if (error) setState((s) => ({ ...s, items: before, error: "That change didn’t save. Try again." }));
    else reload(); // pick up the job's details (title, closed) from the database
  }, [reload]);

  const value = useMemo<Ctx>(() => ({
    ...state,
    signedIn: !!isSignedIn,
    statusOf: (jobId) => state.items.find((i) => i.jobId === jobId)?.status ?? null,
    save: (jobId) => change(
      (items) => [{ jobId, status: "saved", updatedAt: new Date().toISOString(), job: null }, ...items.filter((i) => i.jobId !== jobId)],
      () => db.from("saved_jobs").upsert({ job_id: jobId, status: "saved" }, { onConflict: "user_id,job_id" }),
    ),
    setStatus: (jobId, status) => change(
      (items) => items.map((i) => (i.jobId === jobId ? { ...i, status } : i)),
      () => db.from("saved_jobs").update({ status, updated_at: new Date().toISOString() }).eq("job_id", jobId),
    ),
    remove: (jobId) => change(
      (items) => items.filter((i) => i.jobId !== jobId),
      () => db.from("saved_jobs").delete().eq("job_id", jobId),
    ),
    reload,
  }), [state, isSignedIn, change, db, reload]);

  return <SavedJobsContext.Provider value={value}>{children}</SavedJobsContext.Provider>;
}

function useSavedJobs() {
  const ctx = useContext(SavedJobsContext);
  if (!ctx) throw new Error("useSavedJobs needs SavedJobsProvider");
  return ctx;
}

const STATUS_LABEL: Record<Status, string> = { saved: "Saved", applied: "Applied" };

// On each job card. Signed out, it opens Clerk's sign-in in a pop-up.
export function SaveControl({ jobId, title }: { jobId: string; title: string }) {
  const { signedIn, statusOf, save, setStatus } = useSavedJobs();
  const status = statusOf(jobId);
  const base = "min-h-9 rounded-full border px-3 text-sm font-semibold";

  if (!signedIn) {
    return (
      <SignInButton mode="modal">
        <button type="button" className={`${base} border-accent text-accent hover:bg-accent-soft`} aria-label={`Save ${title} (sign in first)`}>
          Save
        </button>
      </SignInButton>
    );
  }
  if (!status) {
    return (
      <button type="button" onClick={() => save(jobId)} className={`${base} border-accent text-accent hover:bg-accent-soft`} aria-label={`Save ${title}`}>
        Save
      </button>
    );
  }
  return (
    <div role="group" aria-label={`Status for ${title}`} className="flex gap-1">
      {(["saved", "applied"] as Status[]).map((s) => (
        <button
          key={s}
          type="button"
          aria-pressed={status === s}
          onClick={() => setStatus(jobId, s)}
          className={`${base} ${status === s ? "border-accent bg-accent text-white" : "border-line bg-surface hover:border-accent"}`}
        >
          {status === s && "✓ "}{STATUS_LABEL[s]}
        </button>
      ))}
    </div>
  );
}

const safeUrl = (u: string) => (/^https:\/\//i.test(u) ? u : undefined);
const fmtDay = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/Chicago" });

// The signed-in person's list. Nothing shows for someone signed out.
export function MyJobs() {
  const { signedIn, loading, error, items, setStatus, remove, reload } = useSavedJobs();
  if (!signedIn) return null;

  const applied = items.filter((i) => i.status === "applied").length;
  const closed = items.filter((i) => i.job?.closedAt).length;

  return (
    <section id="my-jobs" aria-labelledby="my-jobs-title" className="mt-12 scroll-mt-4">
      <h2 id="my-jobs-title" className="font-display text-3xl text-accent">My jobs</h2>
      {loading && items.length === 0 ? (
        <p className="mt-2 text-muted" role="status">Loading your saved jobs…</p>
      ) : error && items.length === 0 ? (
        <div className="mt-3 rounded-xl border border-line bg-surface px-5 py-4" role="alert">
          <p className="font-semibold">{error}</p>
          <button onClick={reload} className="mt-2 min-h-9 rounded-full border border-accent px-4 text-sm font-semibold text-accent">Try again</button>
        </div>
      ) : items.length === 0 ? (
        <p className="mt-2 rounded-xl border border-dashed border-line bg-surface px-5 py-4 text-muted">
          Nothing saved yet. Press <strong className="text-ink">Save</strong> on a job below to keep track of it here.
        </p>
      ) : (
        <>
          <p className="mt-1 text-muted">
            {items.length} saved · {applied} applied{closed > 0 && <> · <strong className="text-ink">{closed} no longer posted</strong></>}
          </p>
          {error && <p className="mt-2 text-sm font-semibold" role="alert">{error}</p>}
          <ul className="mt-3 divide-y divide-line rounded-xl border border-line bg-surface">
            {items.map((i) => (
              <li key={i.jobId} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  {i.job ? (
                    <a href={safeUrl(i.job.url)} target="_blank" rel="noopener noreferrer" className={`font-semibold underline decoration-line underline-offset-4 hover:decoration-accent ${i.job.closedAt ? "text-muted" : ""}`}>
                      {i.job.title}
                    </a>
                  ) : (
                    <span className="font-semibold text-muted">Saving…</span>
                  )}
                  <p className="text-sm text-muted">
                    {i.job?.employer}
                    {i.job?.closedAt && (
                      <span className="ml-2 rounded-full border border-line px-2 py-0.5 text-xs font-semibold text-ink">
                        No longer posted since {fmtDay(i.job.closedAt)}
                      </span>
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <label className="sr-only" htmlFor={`status-${i.jobId}`}>Status</label>
                  <select
                    id={`status-${i.jobId}`}
                    value={i.status}
                    onChange={(e) => setStatus(i.jobId, e.target.value as Status)}
                    className="min-h-9 rounded-lg border border-line bg-page px-2 text-sm"
                  >
                    <option value="saved">Saved</option>
                    <option value="applied">Applied</option>
                  </select>
                  <button onClick={() => remove(i.jobId)} className="min-h-9 rounded-full px-3 text-sm underline" aria-label={`Remove ${i.job?.title ?? "job"}`}>
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

// The header's corner: Sign in, or the account menu and a link to My jobs.
export function AccountCorner({ children }: { children: ReactNode }) {
  const { signedIn, items } = useSavedJobs();
  return (
    <div className="absolute right-0 top-0 flex items-center gap-3">
      {signedIn ? (
        <>
          <a href="#my-jobs" className="min-h-9 rounded-full border border-aqua px-3 py-1.5 text-sm font-semibold text-hero-ink hover:bg-white/10">
            My jobs{items.length > 0 && ` (${items.length})`}
          </a>
          {children}
        </>
      ) : (
        <SignInButton mode="modal">
          <button type="button" className="min-h-9 rounded-full border border-aqua px-4 py-1.5 text-sm font-semibold text-hero-ink hover:bg-white/10">
            Sign in to save jobs
          </button>
        </SignInButton>
      )}
    </div>
  );
}
