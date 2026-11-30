// Runs the daily refresh by hand (the same code Vercel Cron calls each morning):
//
//   node --env-file=.env.local scripts/refresh_now.ts

import { serviceDb } from "../lib/db.ts";
import { refreshJobs } from "../lib/refresh.ts";

const r = await refreshJobs(serviceDb(), "refresh");
console.log(`Run ${r.runId}: ${r.boardsChecked} boards, ${r.jobsSeen} Chicago data jobs, ${r.jobsOpened} new, ${r.jobsClosed} closed, ${r.errors} errors`);
