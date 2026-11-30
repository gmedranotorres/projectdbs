// Loads the filings pipeline's output into Supabase: employers, then filings.
// Run after scripts/build_employers.ts, whenever the DOL files change:
//
//   node --env-file=.env.local scripts/load_supabase.ts
//
// Upserts, so running it twice changes nothing.

import { readFileSync } from "node:fs";
import { serviceDb } from "../lib/db.ts";

const db = serviceDb();
const { employers } = JSON.parse(readFileSync("data/employers.json", "utf8")) as {
  employers: { key: string; name: string; filings: number; latest: string; byFamily: object; topTitles: string[] }[];
};
const filings = JSON.parse(readFileSync("data/filings.json", "utf8")) as { employer_key: string }[];

async function inChunks<T>(table: string, rows: T[], onConflict: string) {
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await db.from(table).upsert(rows.slice(i, i + 500) as object[], { onConflict });
    if (error) throw new Error(`${table}: ${error.message}`);
  }
}

const run = await db.from("worker_runs").insert({ kind: "load" }).select("id").single();
if (run.error) throw new Error(run.error.message);

await inChunks("employers", employers.map((e) => ({
  key: e.key, name: e.name, filings: e.filings, latest_filing: e.latest, by_family: e.byFamily, top_titles: e.topTitles,
  loaded_at: new Date().toISOString(),
})), "key");
await inChunks("filings", filings, "case_number");

// Employers no longer in the data (renamed by a normalizer fix, say "ADYEN N V" -> "ADYEN")
// are removed; their filings have already moved to the new key, and boards/jobs cascade.
const current = new Set(employers.map((e) => e.key));
const { data: inDb, error: listErr } = await db.from("employers").select("key");
if (listErr) throw new Error(listErr.message);
const stale = (inDb as { key: string }[]).map((e) => e.key).filter((k) => !current.has(k));
if (stale.length) {
  const { error: delErr } = await db.from("employers").delete().in("key", stale);
  if (delErr) throw new Error(delErr.message);
  console.log(`Removed ${stale.length} employers no longer in the data: ${stale.join(", ")}`);
}

await db.from("worker_runs").update({
  finished_at: new Date().toISOString(),
  note: `${employers.length} employers, ${filings.length} filings`,
}).eq("id", run.data.id);

console.log(`Loaded ${employers.length} employers and ${filings.length} filings.`);
