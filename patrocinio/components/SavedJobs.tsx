"use client";

// The tracker: save a job, mark it applied, and see when a saved job is no
// longer posted. Shared state (in the layout), so the Save buttons on the Jobs
// tab, the My jobs tab and the menu's count stay in step. Reads and writes go
// straight to Supabase with the person's Clerk token; row-level security keeps
// each person to their own rows.
//
// Signing in happens on its own page (/sign-in), not in a pop-up: a tester got
// stuck in the pop-up after a wrong password (Nov 29). Save, when signed out,
// remembers the job in this tab (sessionStorage) and goes to
// /sign-in?redirect_url=/?save=<job id>. On return the job is saved only if the
// address matches what this tab remembered, so a link someone sends you can't
// add jobs to your list without a click (security review, Nov 29).

import { Bookmark, BookmarkCheck, CircleCheck, ExternalLink, LogIn, Trash2 } from "lucide-react";
import Link from "next/link";
import { useAuth } from "@clerk/nextjs";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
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
  authLoaded: boolean;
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

// Sign-in link that comes back to `back` afterwards (a path on this site).
export const signInHref = (back: string) => `/sign-in?redirect_url=${encodeURIComponent(back)}`;

const PENDING_KEY = "patrocinio:pending-save";
function rememberPendingSave(jobId: string) {
  try { sessionStorage.setItem(PENDING_KEY, jobId); } catch { /* private mode: the job just won't be saved for them */ }
}
function takePendingSave(): string | null {
  try {
    const v = sessionStorage.getItem(PENDING_KEY);
    sessionStorage.removeItem(PENDING_KEY);
    return v;
  } catch {
    return null;
  }
}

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

  const save = useCallback((jobId: string) => change(
    (items) => [{ jobId, status: "saved", updatedAt: new Date().toISOString(), job: null }, ...items.filter((i) => i.jobId !== jobId)],
    () => db.from("saved_jobs").upsert({ job_id: jobId, status: "saved" }, { onConflict: "user_id,job_id" }),
  ), [change, db]);

  // Back from signing in with ?save=<job id>: save that job only if this tab
  // asked for it (Save was clicked here), then tidy the address.
  const pendingDone = useRef(false);
  useEffect(() => {
    if (!isLoaded || !isSignedIn || pendingDone.current) return;
    const url = new URL(window.location.href);
    const jobId = url.searchParams.get("save");
    if (!jobId) return;
    pendingDone.current = true;
    url.searchParams.delete("save");
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    if (takePendingSave() === jobId) void save(jobId);
  }, [isLoaded, isSignedIn, save]);

  const value = useMemo<Ctx>(() => ({
    ...state,
    signedIn: !!isSignedIn,
    authLoaded: isLoaded,
    statusOf: (jobId) => state.items.find((i) => i.jobId === jobId)?.status ?? null,
    save,
    setStatus: (jobId, status) => change(
      (items) => items.map((i) => (i.jobId === jobId ? { ...i, status } : i)),
      () => db.from("saved_jobs").update({ status, updated_at: new Date().toISOString() }).eq("job_id", jobId),
    ),
    remove: (jobId) => change(
      (items) => items.filter((i) => i.jobId !== jobId),
      () => db.from("saved_jobs").delete().eq("job_id", jobId),
    ),
    reload,
  }), [state, isSignedIn, isLoaded, save, change, db, reload]);

  return <SavedJobsContext.Provider value={value}>{children}</SavedJobsContext.Provider>;
}

export function useSavedJobs() {
  const ctx = useContext(SavedJobsContext);
  if (!ctx) throw new Error("useSavedJobs needs SavedJobsProvider");
  return ctx;
}

const pill = "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold";

// On each job card. Signed out, it goes to the sign-in page and saves on return.
export function SaveControl({ jobId, title }: { jobId: string; title: string }) {
  const { signedIn, statusOf, save, setStatus } = useSavedJobs();
  const status = statusOf(jobId);

  if (!signedIn) {
    return (
      <Link href={signInHref(`/?save=${encodeURIComponent(jobId)}`)} onClick={() => rememberPendingSave(jobId)} className={`${pill} border-accent text-accent hover:bg-accent-soft`} aria-label={`Save ${title} (sign in first)`}>
        <Bookmark aria-hidden className="size-4" /> Save
      </Link>
    );
  }
  if (!status) {
    return (
      <button type="button" onClick={() => save(jobId)} className={`${pill} border-accent text-accent hover:bg-accent-soft`} aria-label={`Save ${title}`}>
        <Bookmark aria-hidden className="size-4" /> Save
      </button>
    );
  }
  return (
    <div role="group" aria-label={`Status for ${title}`} className="flex gap-1">
      <button type="button" aria-pressed={status === "saved"} onClick={() => setStatus(jobId, "saved")}
        className={`${pill} ${status === "saved" ? "border-accent bg-accent text-white" : "border-line bg-surface hover:border-accent"}`}>
        <BookmarkCheck aria-hidden className="size-4" /> Saved
      </button>
      <button type="button" aria-pressed={status === "applied"} onClick={() => setStatus(jobId, "applied")}
        className={`${pill} ${status === "applied" ? "border-accent bg-accent text-white" : "border-line bg-surface hover:border-accent"}`}>
        <CircleCheck aria-hidden className="size-4" /> Applied
      </button>
    </div>
  );
}

const safeUrl = (u: string) => (/^https:\/\//i.test(u) ? u : undefined);
const fmtDay = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/Chicago" });

// The My jobs tab.
export function MyJobs() {
  const { signedIn, authLoaded, loading, error, items, setStatus, remove, reload } = useSavedJobs();

  if (!authLoaded) return <p className="mt-4 text-muted" role="status">Loading…</p>;
  if (!signedIn) {
    return (
      <div className="mt-4 rounded-xl border border-line bg-surface px-5 py-6 text-center">
        <Bookmark aria-hidden className="mx-auto size-8 text-accent" />
        <p className="mt-2 font-semibold">Sign in to keep track of the jobs you save and apply to.</p>
        <p className="mt-1 text-sm text-muted">You’ll also see when a saved job is no longer posted.</p>
        <Link href={signInHref("/my-jobs")} className={`${pill} mt-4 border-accent bg-accent px-5 text-white`}>
          <LogIn aria-hidden className="size-4" /> Sign in
        </Link>
      </div>
    );
  }

  const applied = items.filter((i) => i.status === "applied").length;
  const closed = items.filter((i) => i.job?.closedAt).length;

  if (loading && items.length === 0) return <p className="mt-4 text-muted" role="status">Loading your saved jobs…</p>;
  if (error && items.length === 0) {
    return (
      <div className="mt-4 rounded-xl border border-line bg-surface px-5 py-4" role="alert">
        <p className="font-semibold">{error}</p>
        <button onClick={reload} className={`${pill} mt-2 border-accent text-accent`}>Try again</button>
      </div>
    );
  }
  if (items.length === 0) {
    return (
      <div className="mt-4 rounded-xl border border-dashed border-line bg-surface px-5 py-6 text-center">
        <Bookmark aria-hidden className="mx-auto size-8 text-muted" />
        <p className="mt-2 font-semibold">Nothing saved yet.</p>
        <p className="mt-1 text-sm text-muted">Press <strong className="text-ink">Save</strong> on a job to keep track of it here.</p>
        <Link href="/" className={`${pill} mt-4 border-accent text-accent hover:bg-accent-soft`}>Browse jobs</Link>
      </div>
    );
  }

  return (
    <>
      <p className="mt-1 text-muted">
        {items.length} saved · {applied} applied{closed > 0 && <> · <strong className="text-ink">{closed} no longer posted</strong></>}
      </p>
      {error && <p className="mt-2 text-sm font-semibold" role="alert">{error}</p>}
      <ul className="mt-4 divide-y divide-line rounded-xl border border-line bg-surface">
        {items.map((i) => (
          <li key={i.jobId} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              {i.job ? (
                <a href={safeUrl(i.job.url)} target="_blank" rel="noopener noreferrer" className={`font-semibold underline decoration-line underline-offset-4 hover:decoration-accent ${i.job.closedAt ? "text-muted" : ""}`}>
                  {i.job.title}
                  <ExternalLink aria-label="(opens the job post)" className="ml-1 inline size-4 align-[-2px] text-muted" />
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
              <button onClick={() => remove(i.jobId)} className="inline-flex min-h-9 items-center gap-1 rounded-full px-3 text-sm underline" aria-label={`Remove ${i.job?.title ?? "job"}`}>
                <Trash2 aria-hidden className="size-4" /> Remove
              </button>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
