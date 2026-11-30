# Patrocinio: what changed since v1, and why

**Live:** https://projectdbspatrociniov2.vercel.app · **Code:** `patrocinio/` in this repository · **Focus:** Systems

Patrocinio helps international students find data jobs in Chicago at employers that file for visas, before they apply. v1 (Nov 17) was a list of employers that had filed for visas, with a snapshot of their jobs. v2 (Dec 1) is a job search backed by a database that rechecks every job board each morning, plus a tracker for the jobs you save and apply to.

|  | v1 (Nov 17) | v2 (Dec 1) |
|---|---|---|
| What you browse | 615 employers | 63 open data jobs, filtered by role and level |
| What counts as a data job | loose keywords ("analyst", "AI") | 5 named role families, tested on real titles |
| Jobs | 118, from a one-time snapshot, many not data jobs | 63 real data jobs at 15 employers, rechecked daily |
| Job boards | guessed from names, unchecked | 47 kept after checking the company name each board reports |
| Data | JSON files in the repo | Supabase: 6 tables, grants and row-level security on each |
| Accounts | none | Sign in, save jobs, mark them applied, see "no longer posted" |
| Tests | 18 | 80, plus a row-level security test run in Supabase |

## Why: what people told me

- **v1 testers (4 people, Nov 17).** They got stuck on Field and City, which looked clickable but were locked (fixed the same day). They said *"No conozco las compañías"* ("I don't know the companies"), and they asked to filter by level: *"filtrar por junior, senior"*. They found the page *"desordenado"* (messy). 3 of 4 wouldn't use it.
- **The TA's feedback on v1.** There was too much reading, and it was "a bit dark." They suggested sections, a chart, filters for a specific role, saying that other cities are coming, and tracking applications and jobs that are no longer posted. They also asked how "data jobs" was decided: *"transaction risk software engineer… is that considered a data job?"*
- **v2 testers (2 people, Nov 29).** One got stuck in the sign-in pop-up after a wrong password. Both asked for a menu with a separate Jobs tab. One found the page text-heavy and asked for icons.

## What changed

### 1. Lead with jobs, not employers
*Because testers didn't know the companies, and choosing by company was the hard part.*

The home page is now the list of open jobs. Each job shows its employer, location, date, role and level, plus "N visa filings for data roles," which opens the filings behind it: job title, wage level and decision date. The 629 employers moved to their own tab.

### 2. Strict rules for what counts as a data job
*Because the TA questioned the definition, and the v1 job list included Collections Analyst, Investment Banking Analyst and "Specialist Seller (AI Products)."*

There's one set of rules for both jobs and filings (`lib/families.ts`). A title must name the work itself, and it gets one of five role families: Data Science, Analytics & BI, Data Engineering, ML & AI Engineering, or Quantitative Research. Titles that only mention data or AI (product managers, sales, compliance) are left out. 45 tests use real titles, including the TA's examples. The About tab explains the rules.

**Result:** the jobs went from 118 to the ones that are really data jobs (63 on Nov 29).

### 3. Filters, sorting, and a menu with tabs
*Because v1 testers asked for level filters and more options, the TA asked to filter by role and to sort, and both v2 testers asked for a Jobs tab.*

- **Filters:** role and level (internship, entry, mid, senior), search, and sort by newest or by most visa filings. There's a result count, "Clear filters," and an empty state.
- **Tabs:** Jobs · My jobs · Employers · About are separate pages. The menu sticks to the top, and on phones it's an icon tab bar.
- **Icons:** beside every action and label (Save, Applied, opens the job post, search, location, date).

### 4. A database that keeps jobs current (the Systems core)
*Because the jobs were a snapshot, and the TA asked about jobs that are no longer posted.*

- **Data model.** Supabase holds `employers`, `filings`, `boards`, `jobs`, `worker_runs` and `saved_jobs`. Each job has `first_seen_at`, `last_seen_at` and `closed_at`. Schema, grants and row-level security are in `supabase/migrations/`.
- **Two speeds of background work:**
  - **Discovery** (by hand, about 1 minute, ~5,000 requests) finds each employer's job board on Greenhouse, Lever or Ashby.
  - **The daily refresh** (Vercel Cron, 5 AM Chicago time, about 2 seconds) rechecks only the 47 known boards. New jobs get "first seen," jobs still there get "last seen," and jobs that disappear get "closed." Saved jobs that close show **"No longer posted since…"**
- **A board name check.** v1 guessed boards from employer names and took whatever answered. v2 checks the company name the board reports. On Nov 29, this rejected 38 of 81 boards: `charles` isn't Charles Schwab, `sunrise` is Sunrise *Management* (not Sunrise Futures), `relativity` is Relativity *Space*, and `cornerstone` is a child development center.
- **Failures don't become false facts.** If a board times out or rate-limits (Greenhouse returned 429 to 36 of 47 boards during back-to-back runs on Nov 29), the refresh closes nothing, and 429s are retried with backoff. Every run leaves a row in `worker_runs`.
- **Data fixes found along the way:**
  - The Muse API, the jobs source in the proposal, is gone.
  - "Adyen N.V." needed European legal forms in the name normalizer.
  - 4 visa cases appeared in two quarters' files and are now counted once.
  - New Supabase projects don't grant table access to the API roles by default, so the grants are now written explicitly.

### 5. Sign in and track the jobs you apply to
*Because the TA suggested tracking applications, and a v2 tester got stuck in the sign-in pop-up.*

- **Signing in** uses Clerk, on its own page, not a pop-up. Pressing Save while signed out takes you to sign in and back, and saves that job.
- **My jobs:** save, mark applied, remove, and see which saved jobs are no longer posted.
- **Row-level security is the only gate:** the browser writes with the person's token, so there's no API route to forget a check in. A SQL test acts as two people and a signed-out visitor, and it passes.

### 6. A page you can scan
*Because the TA said there was a lot of reading, it was "a bit dark," and they suggested a chart.*

- **Layout:** the deep-water header from the proposal stays, and the page below is light, with contrast checked (text 15:1, links 4.7:1).
- **Numbers and chart:** three big numbers and a bar chart of open jobs by role on the About tab. Clicking a bar opens Jobs filtered to that role.
- **"Other fields and cities coming soon"** is in the header on every page.
- **Checked at both widths:** every page was reviewed in screenshots at 390 px and 1440 px. That review fixed alignment, a muddy wave, numbers too tall on phones, "New" on every job, and Save jumping under long titles. There are designed loading, empty and error states.

### 7. Security pass
A fresh Claude Code session reviewed the whole project. It found nothing critical and five smaller problems. Four are fixed and tested (a sign-in redirect bypass, missing anti-framing headers, a link that could save a job without a click, and public debug columns), and one is a known limit (Clerk's development instance). Details: [SECURITY_PASS.md](SECURITY_PASS.md).

## What's still open

- **More fields:** software engineering and finance. The data is already extracted. v1's only tester who is searching in the US now said this would make them use it.
- **Coverage:** large employers (Google, JPMorgan, Deloitte) post on their own careers sites, so they show filings but no jobs.
- **Test the tabs version with more students** searching in the US now. v2 was tested with two people, and the sign-in and save fixes were confirmed by hand on the live site.
- **Production setup:** a custom domain for a Clerk production instance, and a full Content-Security-Policy.

## Commits since v1

```
07ef0f1  jobs first, role families, filters, and a light page
6d17f5c  Supabase, daily job refresh, and a board name check
cc5bfbc  sign in and track the jobs you applied to
c09f12d  design pass at 390 and 1440 px
dbecd02  tabs, sign-in page, and icons, from testing v2
9441cb0  fixes from the fresh-session security review
```
