// The daily refresh: recheck every active job board, and keep `jobs` in step.
//
//   new job on a board                 -> inserted, first_seen_at = now
//   job still there                    -> last_seen_at = now
//   job gone from a board that answered -> closed_at = now   ("No longer posted")
//   job comes back                     -> closed_at cleared
//   board didn't answer (timeout, 5xx) -> nothing closed: a failed check is not
//                                         evidence that jobs closed
//   board no longer exists (404)       -> board marked inactive, its jobs closed
//
// Each run leaves a row in worker_runs, which the page uses to say when jobs
// were last checked. Called by app/api/refresh/route.ts (Vercel Cron, daily)
// and by scripts/discover_boards.ts after it finds new boards.

import type { SupabaseClient } from "@supabase/supabase-js";
import { CHICAGO, fetchBoardJobs, type Service } from "./boards.ts";
import { pool } from "./db.ts";
import { familyOfTitle, levelOfTitle } from "./families.ts";

type Board = { id: number; employer_key: string; service: Service; slug: string };

export type RefreshResult = {
  runId: number; boardsChecked: number; jobsSeen: number; jobsOpened: number; jobsClosed: number; errors: number;
};

async function must<T>(q: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return data;
}

export async function refreshJobs(db: SupabaseClient, kind: "refresh" | "discovery" = "refresh"): Promise<RefreshResult> {
  const run = await must(db.from("worker_runs").insert({ kind }).select("id").single()) as { id: number };
  const boards = await must(db.from("boards").select("id, employer_key, service, slug").eq("active", true)) as Board[];
  const totals = { jobsSeen: 0, jobsOpened: 0, jobsClosed: 0, errors: 0 };
  const errors: string[] = [];

  await pool(boards.map((b) => async () => {
    const now = new Date().toISOString();
    let posted;
    try {
      posted = await fetchBoardJobs(b.service, b.slug);
    } catch (e) {
      totals.errors++;
      errors.push(`${b.service}:${b.slug}`);
      await db.from("boards").update({ last_checked_at: now, last_error: String(e).slice(0, 300) }).eq("id", b.id);
      return;
    }

    const open = await must(db.from("jobs").select("id").eq("board_id", b.id).is("closed_at", null)) as { id: string }[];
    const openIds = new Set(open.map((j) => j.id));

    if (posted === null) {
      // The board is gone: everything on it is closed.
      if (openIds.size) await must(db.from("jobs").update({ closed_at: now }).in("id", [...openIds]));
      totals.jobsClosed += openIds.size;
      await db.from("boards").update({ active: false, last_checked_at: now, last_error: "board not found (404)" }).eq("id", b.id);
      return;
    }

    const rows = posted
      .filter((j) => CHICAGO.test(j.location) && /^https:\/\//i.test(j.url) && familyOfTitle(j.title))
      .map((j) => ({
        id: j.id, board_id: b.id, employer_key: b.employer_key, title: j.title.trim(), location: j.location,
        url: j.url, published_on: j.published || null, family: familyOfTitle(j.title), level: levelOfTitle(j.title),
        last_seen_at: now, closed_at: null, // first_seen_at is left out, so it's only set on insert
      }));
    if (rows.length) await must(db.from("jobs").upsert(rows, { onConflict: "id" }));

    const seen = new Set(rows.map((r) => r.id));
    const toClose = [...openIds].filter((id) => !seen.has(id));
    if (toClose.length) await must(db.from("jobs").update({ closed_at: now }).in("id", toClose));

    totals.jobsSeen += rows.length;
    totals.jobsOpened += rows.filter((r) => !openIds.has(r.id)).length;
    totals.jobsClosed += toClose.length;
    await db.from("boards").update({ last_checked_at: now, last_error: null }).eq("id", b.id);
  }), 8);

  await must(db.from("worker_runs").update({
    finished_at: new Date().toISOString(),
    boards_checked: boards.length,
    jobs_seen: totals.jobsSeen,
    jobs_opened: totals.jobsOpened,
    jobs_closed: totals.jobsClosed,
    errors: totals.errors,
    note: errors.length ? `no answer from ${errors.join(", ")}` : "",
  }).eq("id", run.id));

  return { runId: run.id, boardsChecked: boards.length, ...totals };
}
