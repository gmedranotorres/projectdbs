# Patrocinio

International students searching for US jobs can't tell which ones are open to them. Patrocinio shows which Chicago employers have filed for visas for data roles, and which of those employers are hiring now.

**Core task:** find open data jobs in Chicago at employers that file visas, narrow them by role and level, check the filings behind each employer, and open the job post. Signed in (Clerk), save jobs, mark them applied, and see when a saved job is no longer posted.

Live site: https://projectdbs-patrociniov1.vercel.app

Plan for v2, from testing v1 with four people: [V2_PLAN.md](V2_PLAN.md) · Security pass: [SECURITY_PASS.md](SECURITY_PASS.md)

**Pages:** Jobs (`/`, filters and the job list) · My jobs (`/my-jobs`, the tracker) · Employers (`/employers`) · About the data (`/about`, numbers, chart, rules and sources) · Sign in (`/sign-in`, `/sign-up`, which only return to paths on this site).

## How the data moves

```
DOL visa filings (4 × .xlsx, 420 MB, FY2025)
   │  scripts/extract_filings.py     keeps Chicago, IL rows (10,385 of 2.4M)
   ▼
data/chicago_filings.csv  (not in git)
   │  scripts/build_employers.ts     certified + data role family, one row per case,
   │                                 grouped by normalized employer name
   ▼
data/employers.json, data/filings.json
   │  scripts/load_supabase.ts       upserts into Supabase           (by hand, when the DOL data changes)
   ▼
Supabase ── employers ─┬─< filings
                       └─< boards ─< jobs        worker_runs   saved_jobs
                            ▲          ▲
   scripts/discover_boards.ts          │          (by hand, occasionally: ~5,000 requests, ~1 min)
     guesses each employer's board on Greenhouse, Lever, Ashby,
     keeps it only if the name check passes (lib/boards.ts)
                                       │
   app/api/refresh  ── lib/refresh.ts  (Vercel Cron, daily at 11:00 UTC: 47 boards, ~2 s)
     rechecks every active board: new jobs get first_seen_at, jobs still
     there get last_seen_at, jobs gone get closed_at ("No longer posted")
   ▼
app/page.tsx  reads with the public key (lib/results.ts), rebuilt hourly and after each refresh
```

The schema, grants and row-level security are in `supabase/migrations/`.

## Rules that decide what you see

- **Filings counted:** `Certified` and `Certified - Withdrawn`. Denied and withdrawn filings are left out. See `lib/roles.ts`.
- **Data roles** (`lib/families.ts`, one set of rules for jobs and filings): a title counts when it names data work, and gets one of five role families: Data Science, Analytics & BI, Data Engineering, ML & AI Engineering, Quantitative Research. Titles that only mention data or AI (product managers, sales, compliance, collections analysts) are left out. A filing with an unclear title still counts when the employer filed it under a data occupation code: 15-2051 (Data Scientists, BI Analysts), 15-2041 (Statisticians), 15-2031 (Operations Research Analysts), 15-1243 (Database Architects, Data Warehousing). Tests on real titles: `lib/families.test.ts`.
- **Level** (entry, mid, senior, internship): from words in the job title.
- **City:** the filing's main worksite is Chicago, IL. Suburbs are not included yet.
- **Employer names** (`lib/normalize.ts`): upper-cased, with punctuation and legal endings (LLC, Inc., N.A., U.S., & Co.…) removed, so "Google LLC" and "GOOGLE, L.L.C." group together.
- **Finding job boards** (`lib/boards.ts`, `scripts/discover_boards.ts`): for "CHIME FINANCIAL" it tries `chimefinancial`, `chime-financial`, and then the first word, `chime`, on each service. A first-word guess is only tried for distinctive words (not "American", "University"…).
- **Board name check** (`verifyBoard`, tests in `lib/boards.test.ts`): a full-name guess is kept unless the board reports another company. A first-word guess is kept only when the board reports the employer's full name (Greenhouse does; Lever and Ashby don't, so their first-word guesses are dropped). On Nov 29 this rejected 38 of 81 boards, among them `charles` (not Charles Schwab), `sunrise` (Sunrise Management, not Sunrise Futures), `relativity` (Relativity Space, not Relativity ODA) and `leland` (not Stanford).
- **Keeping jobs current** (`lib/refresh.ts`): a board that doesn't answer (timeout, 429, 5xx) closes nothing, since a failed check isn't evidence a job closed. 429s are retried with backoff, honoring `Retry-After`.
- **Jobs shown:** location includes Chicago, and the title is in a data role family.
- `lib/match.ts` matches a job post's company name to filing employers (exact or prefix), for a future aggregator jobs source.

## Known data problems found along the way

- Some cells arrive as Excel formulas (`="15-2051.00"`, `="Lead Business Intelligence Engineer"`), so the same occupation appeared twice until cleaned.
- Some city cells are numbers, not text.
- Some employers file consulting titles under data codes (Deloitte's top titles are "Consultant" and "Manager"). v2 keeps them, because the code is what the employer told the DOL, and the page explains it.
- **v1's jobs filter was too loose** (it matched "analyst", "AI", "quantitative"), so 118 jobs included Collections Analyst and Investment Banking Analyst. v2's role families cut that to the real data jobs (the TA's feedback).
- **The Muse API, the jobs source in the proposal, is gone.** On Nov 17, 2026 it answered 403 to servers and "We couldn't find that page" in a browser. v1 switched to employers' own job boards.
- **Board guessing finds wrong companies, too** (v1: `leland` for Stanford, `charles` for Charles Schwab). v2 adds the name check above. It also drops some real boards it can't confirm, like Enova ("Enova International" vs "Enova Financial"), which would need a person to review.
- **Greenhouse rate-limits** (429) when asked too fast. On Nov 29, two discovery runs in a row made 36 of 47 boards fail; the refresh closed nothing, as designed, and v2 now retries with backoff.
- **"Adyen N.V."** didn't match its board until Dutch and other European legal forms (N.V., B.V., AG, GmbH…) were added to the normalizer.
- **Coverage:** 47 verified boards for 629 employers. Large employers (Google, JPMorgan, Deloitte) use their own careers sites, so they show filings but no jobs, and the page says so.

## Run it

```bash
npm install
npm test          # name normalizer, matcher, role family and level tests
npm run dev       # http://localhost:3000
```

Keys go in `.env.local` (git-ignored; agents are denied access): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (server only), `CRON_SECRET`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` (server only). The same ones go in Vercel's environment variables.

Rebuild and load the data (download the FY2025 LCA disclosure files from dol.gov → Foreign Labor Certification → Performance Data → Disclosure Data):

```bash
python3 scripts/extract_filings.py path/to/LCA_Disclosure_Data_FY2025_Q*.xlsx > data/chicago_filings.csv
node scripts/build_employers.ts
node --env-file=.env.local scripts/load_supabase.ts
node --env-file=.env.local scripts/discover_boards.ts    # find boards (occasionally)
node --env-file=.env.local scripts/refresh_now.ts        # the daily refresh, by hand
```

## Security

- **Keys:** only in `.env.local` and Vercel's environment variables; `.env*` and `env.local` are git-ignored, and `.claude/settings.json` denies agents access to them. The job-board APIs need no key.
- **Two Supabase keys, on purpose** (`lib/db.ts`): the page reads with the public (anon) key. Only server-side scripts and the refresh route use the service-role key, which can write.
- **Grants and row-level security on every table** (`supabase/migrations/`): anyone can read `employers`, `filings`, `boards`, `jobs`, `worker_runs`, and nobody but the service role can write them. `saved_jobs` is for signed-in users only, and each person can only read and change their own rows (`auth.jwt()->>'sub'`, Clerk as Supabase's third-party auth). `TRUNCATE` is never granted, since it ignores row-level security.
- **The tracker has no API route:** the browser talks to Supabase with the person's Clerk token (`lib/supabase-browser.ts`), and row-level security is the only gate, so there's no server code to forget a check in.
- **Row-level security test** (`supabase/tests/row_level_security.sql`, run in the SQL Editor): acts as two signed-in people and a signed-out visitor, checks that B can't read, change, remove or forge A's saved jobs, that signed-in people can't change public data, and that signed-out visitors can't touch saved jobs. Rolls back. Passed on Nov 29.
- **The refresh route** answers 401 unless the request carries `Authorization: Bearer <CRON_SECRET>` (compared in constant time), so nobody else can trigger writes or make the app hammer the job boards.
- **Sign-in redirects** only return to pages on this site (`lib/redirect.ts`, tested against `/\evil.example`-style bypasses), and `?save=` only saves a job if Save was clicked in that tab.
- **Headers:** `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `nosniff` and a referrer policy on every page (`next.config.ts`).
- **Debug columns** (`boards.last_error`, `worker_runs.note`) aren't readable with the public key.
- **Known limit:** the live site uses a Clerk *development* instance; production needs a custom domain.
- **Links from job boards** are third-party data: only `https://` links are stored (a check in the database) and rendered.

A filing doesn't promise sponsorship, and this is not legal advice.
