// Finds each employer's public job board (slow: ~5,000 requests, about a
// minute), checks it belongs to the employer, saves it to `boards`, then runs
// a refresh so its jobs land in `jobs`. Run occasionally, by hand:
//
//   node --env-file=.env.local scripts/discover_boards.ts
//
// The daily refresh (lib/refresh.ts) only rechecks the boards found here,
// which takes seconds, so it fits in a scheduled function.

import { fetchBoardJobs, fetchBoardName, SERVICES, slugsFor, verifyBoard } from "../lib/boards.ts";
import { pool, serviceDb } from "../lib/db.ts";
import { refreshJobs } from "../lib/refresh.ts";

const db = serviceDb();
const { data: employers, error } = await db.from("employers").select("key, name");
if (error) throw new Error(error.message);

const started = Date.now();
type Found = { employer_key: string; service: string; slug: string; found_by: string; board_name: string | null; verified: boolean; active: boolean };
const found: Found[] = [];
const failed: string[] = [];

await pool((employers as { key: string; name: string }[]).map((e) => async () => {
  for (const { slug, foundBy } of slugsFor(e.key)) {
    for (const service of SERVICES) {
      let jobs;
      try {
        jobs = await fetchBoardJobs(service, slug);
      } catch (e) {
        failed.push(`${service}:${slug} (${e instanceof Error ? e.message.split(" failed: ")[1] : e})`);
        continue; // couldn't check: not the same as "no board"
      }
      if (!jobs || jobs.length === 0) continue;
      const boardName = await fetchBoardName(service, slug);
      const verified = verifyBoard(e.key, foundBy, boardName);
      found.push({ employer_key: e.key, service, slug, found_by: foundBy, board_name: boardName, verified, active: verified });
      if (verified) return; // first verified board wins; a rejected guess lets the next one try
    }
  }
}), 6); // gentle: Greenhouse answers 429 when asked too fast

if (found.length) {
  const { error: upErr } = await db.from("boards").upsert(found, { onConflict: "service,slug,employer_key" });
  if (upErr) throw new Error(upErr.message);
}
const kept = found.filter((f) => f.verified);
if (failed.length) console.log(`${failed.length} checks failed even after retries (not counted as "no board"): ${failed.slice(0, 10).join(", ")}`);
console.log(`${employers!.length} employers checked in ${Math.round((Date.now() - started) / 1000)}s`);
console.log(`${found.length} boards found: ${kept.length} kept, ${found.length - kept.length} rejected by the name check`);
for (const f of found.filter((f) => !f.verified)) console.log(`  rejected ${f.service}:${f.slug} for ${f.employer_key} (board says: ${f.board_name ?? "no name"})`);

const r = await refreshJobs(db, "discovery");
console.log(`Refresh: ${r.boardsChecked} boards, ${r.jobsSeen} Chicago data jobs, ${r.jobsOpened} new, ${r.jobsClosed} closed, ${r.errors} errors`);
