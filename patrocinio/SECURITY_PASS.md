# Patrocinio v2: security pass

Live site: https://projectdbspatrociniov2.vercel.app · Code: `patrocinio/` in this repository.

**What Patrocinio holds:**
- **Public data.** Department of Labor visa filings, employers, job boards and open jobs. Anyone can read it. Only the server can change it.
- **One kind of personal data.** Each signed-in person's saved jobs and their status (saved or applied), under their Clerk user id.

The app calls no AI model.

## 1. The brief's checklist

| Check | Result | Evidence |
|---|---|---|
| Each API route that reads or changes someone's data checks who's signed in | ✅ | The only API route is `/api/refresh`, the daily job refresh. It holds no personal data, but it writes to the database, so it's locked: it answers 401 unless the request carries `Authorization: Bearer <CRON_SECRET>`. The secret is compared in constant time, and the route refuses every request if the secret isn't set. **Tested** with no secret, a wrong secret and the right secret: on my Mac, and on the live site. **Saved jobs have no API route.** The browser talks to Supabase with the person's Clerk token, so row-level security is the only gate, and there's no server code that could forget a check. |
| Each Supabase table has a grant and row-level security | ✅ | All 6 tables have row-level security on and explicit grants (`supabase/migrations/`). `employers`, `filings` and `jobs`: anyone can read, only the server's key can write. `boards` and `worker_runs`: anyone can read only the columns the page uses (finding 5 below). `saved_jobs`: signed-in users only, each limited to their own rows (`auth.jwt()->>'sub'`), and never `TRUNCATE`, which ignores row-level security. **Tested** with `supabase/tests/row_level_security.sql`, which acts as two signed-in people and a signed-out visitor, then rolls back. **PASS** on Nov 29. |
| Keys out of the repository; a deny rule keeps agents out of `.env` | ✅ | Keys live only in `.env.local` and Vercel's environment variables. `.env*` and `env.local` are git-ignored, and `.claude/settings.json` denies agents reading or editing them. The fresh-session review found no secrets anywhere in git history, and no server key in the browser bundle. In Vercel, the Clerk publishable key is "Config" (it's public by design) and the secret keys are "Secret". |
| If the app calls a model: rate limit and token cap | n/a | No model calls. |

## 2. Fresh-session review (Nov 29)

A new Claude Code session, with no context from the build, reviewed the whole project: *"Review my whole patrocinio project for security problems. List what you find, most serious first, and how you'd check each fix."* It found nothing critical and five smaller problems.

| # | Found | Fixed | Checked |
|---|---|---|---|
| 1 | **The sign-in redirect check could be bypassed.** It accepted any address starting with `/` but not `//`. Browsers read `\` as `/` and drop tabs, so `/\evil.example` became `https://evil.example`. A link could send someone to a fake site right after a real sign-in. | One shared function, `lib/redirect.ts`, now resolves the address the way a browser does, and keeps it only if it stays on this site. Both sign-in and sign-up use it. | 10 tests in `lib/redirect.test.ts`: the reviewer's bypasses (`/\evil.example`, `/<tab>/evil.example`, `//evil.example`) plus `javascript:` and full URLs all go home, and real paths like `/?save=greenhouse:1` come back unchanged. By hand on the live site: signing in at `/sign-in?redirect_url=/%5Cexample.com` stays on Patrocinio. |
| 2 | **No anti-framing headers.** Another site could load Patrocinio in a hidden frame and trick a signed-in person into clicking Save or Remove (clickjacking). | `next.config.ts` sends `Content-Security-Policy: frame-ancestors 'none'`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff` and `Referrer-Policy: strict-origin-when-cross-origin` on every page. | `curl -sI` shows all four headers. A test page that framed the site was blocked by the browser: *"violates … frame-ancestors 'none'. The request has been blocked."* Sign-in still works. |
| 3 | **The live site uses a Clerk development instance** (`pk_test_`), which isn't meant for real users. | Not changed for the fair. A Clerk production instance needs a domain I own, and Clerk doesn't accept a `vercel.app` address. Recorded as a known limit (below). | — |
| 4 | **A `?save=` link saved a job without a click.** Opening `/?save=<job id>` while signed in added that job to your own list. | Save, when clicked while signed out, remembers the job in that browser tab (sessionStorage). After sign-in, the job is saved only if the address matches what the tab remembered. | By hand: signed in, opening `/?save=<id>` in a new tab saves nothing. Signed out, Save → sign in → that job is saved. |
| 5 | **Debug columns were public.** The public key (in the page, as intended) could read `boards.last_error` (error text, API URLs) and `worker_runs.note`. | Migration `20261130000000_limit_public_columns.sql`: the public key can read only the columns the page uses (`boards`: id, employer, service, slug, found_by, active; `worker_runs`: kind, finished_at). | New cases in the row-level security test expect "permission denied" for those columns, and it passes. From outside with the public key: `last_error` and `note` give **DENIED (42501)**, while `service` and `slug` are allowed. All four tabs still build and show 63 jobs and 47 boards. |

The reviewer also confirmed these were already fine:
- the refresh route's lock
- `saved_jobs` isolation
- no `TRUNCATE` for the API roles
- https-only job links, checked in the database and again when rendered
- board names validated before any URL is built, so the server's requests can't be sent elsewhere
- no raw HTML rendering
- `npm audit` with 0 vulnerabilities

## 3. Earlier checks, while building

- **The "page reads, server writes" split.** The page reads with the public key. Only server-side scripts and the refresh route use the service-role key (`lib/db.ts`, which throws if it's ever run in a browser).
- **Third-party data is untrusted.** Job links from job boards must be `https://`: there's a check in the database, and another when rendering. Board slugs must match `^[a-z0-9-]+$` before a URL is built.
- **A failed check never closes jobs.** If a job board times out or rate-limits (Greenhouse's 429 on Nov 29), the refresh closes nothing. 429s are retried, honoring `Retry-After`.
- **Dependencies.** A moderate Next.js advisory was found and fixed in v1 (16.4.4 → 16.4.6). `npm audit` shows 0 vulnerabilities after adding Supabase, Clerk and the icon library.
- **v1's `/security-review`:** no findings.

## 4. Known limits

- **Clerk development instance**, see finding 3. Moving to production needs a custom domain and a new Clerk domain in Supabase's third-party auth.
- **No full Content-Security-Policy yet**, only `frame-ancestors`. Clerk needs specific script and frame sources, and getting them wrong breaks sign-in, so this waits until after the fair.
- **The job-board name check is deliberately strict.** It drops some real boards it can't confirm (for example Enova). They'd need a person to review them in the `boards` table.
