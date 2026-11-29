# Patrocinio (v1)

International students searching for US jobs can't tell which ones are open to them. Patrocinio shows which Chicago employers have filed for visas for data roles, and which of those employers are hiring now.

**Core task:** choose a field and a city (v1: data roles in Chicago), see the employers that filed for visas with the filings behind each one, and open their current job posts.

Live site: https://projectdbs-patrociniov1.vercel.app

Plan for v2, from testing v1 with four people: [V2_PLAN.md](V2_PLAN.md)

## How the data moves

```
DOL visa filings (4 × .xlsx, 420 MB, FY2025)
   │  scripts/extract_filings.py      keeps Chicago, IL rows (10,385 of 2.4M)
   ▼
data/chicago_filings.csv  (not in git)
   │  scripts/build_employers.ts      certified + data roles, grouped by normalized name
   ▼
data/employers.json  (1,652 filings → 629 employers, in git)
   │  scripts/fetch_jobs.ts           guesses each employer's job board on
   │                                  Greenhouse, Lever and Ashby (public APIs, no key),
   │                                  keeps jobs in Chicago in a data role family
   ▼
data/jobs.json  (83 boards found → 16 employers hiring, 67 jobs, Nov 29 2026)
   ▼
lib/results.ts  joins jobs to employers  →  app/page.tsx
```

## Rules that decide what you see

- **Filings counted:** `Certified` and `Certified - Withdrawn`. Denied and withdrawn filings are left out. See `lib/roles.ts`.
- **Data roles** (`lib/families.ts`, one set of rules for jobs and filings): a title counts when it names data work, and gets one of five role families: Data Science, Analytics & BI, Data Engineering, ML & AI Engineering, Quantitative Research. Titles that only mention data or AI (product managers, sales, compliance, collections analysts) are left out. A filing with an unclear title still counts when the employer filed it under a data occupation code: 15-2051 (Data Scientists, BI Analysts), 15-2041 (Statisticians), 15-2031 (Operations Research Analysts), 15-1243 (Database Architects, Data Warehousing). Tests on real titles: `lib/families.test.ts`.
- **Level** (entry, mid, senior, internship): from words in the job title.
- **City:** the filing's main worksite is Chicago, IL. Suburbs are not included yet.
- **Employer names** (`lib/normalize.ts`): upper-cased, with punctuation and legal endings (LLC, Inc., N.A., U.S., & Co.…) removed, so "Google LLC" and "GOOGLE, L.L.C." group together.
- **Finding job boards** (`scripts/fetch_jobs.ts`): for "CHIME FINANCIAL" it tries `chimefinancial`, `chime-financial`, and then the first word, `chime`, on each service. A first-word guess is only tried for distinctive words (not "American", "University"…), and the page labels it so people can check it's the same company.
- **Jobs shown:** location includes Chicago, and the title is in a data role family.
- `lib/match.ts` matches a job post's company name to filing employers (exact or prefix). It isn't used by the v1 page; it's ready for an aggregator jobs source in v2.

## Known data problems found along the way

- Some cells arrive as Excel formulas (`="15-2051.00"`, `="Lead Business Intelligence Engineer"`), so the same occupation appeared twice until cleaned.
- Some city cells are numbers, not text.
- Some employers file consulting titles under data codes (Deloitte's top titles are "Consultant" and "Manager"). v2 keeps them, because the code is what the employer told the DOL, and the page explains it.
- **v1's jobs filter was too loose** (it matched "analyst", "AI", "quantitative"), so 118 jobs included Collections Analyst and Investment Banking Analyst. v2's role families cut that to the real data jobs (the TA's feedback).
- **The Muse API, the jobs source in the proposal, is gone.** On Nov 17, 2026 it answered 403 to servers and "We couldn't find that page" in a browser. v1 switched to employers' own job boards.
- **Board guessing finds wrong companies, too.** The first word of "The Leland Stanford, Jr University" found an Ashby board called `leland`, and Charles Schwab found `charles`. None of these had Chicago data jobs, so none reach the page, but a check of the board's company name is needed before this scales.
- **Coverage:** 79 boards for 615 employers. Large employers (Google, JPMorgan, Deloitte) use their own careers sites, so they show filings but no jobs.

## Run it

```bash
npm install
npm test          # name normalizer, matcher, role family and level tests
npm run dev       # http://localhost:3000
```

Rebuild the data (download the FY2025 LCA disclosure files from dol.gov → Foreign Labor Certification → Performance Data → Disclosure Data):

```bash
python3 scripts/extract_filings.py path/to/LCA_Disclosure_Data_FY2025_Q*.xlsx > data/chicago_filings.csv
node scripts/build_employers.ts
```

Refresh the jobs (about 2 minutes, ~5,000 small requests at 12 at a time):

```bash
node scripts/fetch_jobs.ts
```

## Security

- No API keys: the Greenhouse, Lever and Ashby job-board APIs are public, and the site calls nothing at runtime.
- `.env*` is git-ignored, and `.claude/settings.json` denies agents access to `.env` files.
- No database or user accounts in v1, so there is no row-level security to set up yet. It arrives with Supabase in v2.

A filing doesn't promise sponsorship, and this is not legal advice.
