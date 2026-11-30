-- Patrocinio v2: the data model.
--
--   employers ─┬─< filings          (DOL visa filings, loaded from the pipeline)
--              ├─< boards ─< jobs   (job boards found, and the jobs on them)
--              │                    jobs.closed_at is set when a job disappears
--   worker_runs                     (one row per refresh, for freshness and debugging)
--   saved_jobs  (per person, Clerk user id, row-level security)
--
-- Who can do what:
--   anon / authenticated  read employers, filings, boards, jobs, worker_runs. Never write them.
--   service_role          writes them: the loader script and the daily refresh, server side only.
--                         (service_role bypasses row-level security by design.)
--   authenticated         reads and changes only their own saved_jobs rows.
-- Clerk is Supabase's third-party auth provider, so auth.jwt()->>'sub' is the Clerk user id (as in A4).

-- ── Public data ──────────────────────────────────────────────────────────────

create table public.employers (
  key text primary key,                      -- normalized name, lib/normalize.ts
  name text not null,                        -- most common spelling in the filings
  filings integer not null check (filings > 0),
  latest_filing date not null,
  by_family jsonb not null default '{}',     -- filings per role family, lib/families.ts
  top_titles text[] not null default '{}',
  loaded_at timestamptz not null default now()
);

create table public.filings (
  case_number text primary key,              -- the DOL's case number
  employer_key text not null references public.employers (key) on delete cascade,
  job_title text not null,
  soc_title text not null default '',
  family text not null check (family in ('data-science', 'analytics', 'data-engineering', 'ml-ai', 'quant')),
  wage_level text not null default '',       -- I to IV, or empty
  decision_date date not null,
  positions integer not null default 1
);
create index filings_employer_key_idx on public.filings (employer_key, decision_date desc);

create table public.boards (
  id bigint generated always as identity primary key,
  employer_key text not null references public.employers (key) on delete cascade,
  service text not null check (service in ('greenhouse', 'lever', 'ashby')),
  slug text not null,
  found_by text not null check (found_by in ('exact', 'prefix')),  -- full name, or first word only
  board_name text,                           -- the company name the board reports, when it reports one
  verified boolean not null default false,   -- board_name matches the employer
  active boolean not null default true,      -- false: rejected, or the board is gone
  discovered_at timestamptz not null default now(),
  last_checked_at timestamptz,
  last_error text,
  unique (service, slug, employer_key)
);
create index boards_employer_key_idx on public.boards (employer_key);

create table public.jobs (
  id text primary key,                       -- "<service>:<the board's job id>"
  board_id bigint not null references public.boards (id) on delete cascade,
  employer_key text not null references public.employers (key) on delete cascade,
  title text not null,
  location text not null default '',
  url text not null check (url ~* '^https://'),  -- only https links reach the page
  published_on date,
  family text check (family in ('data-science', 'analytics', 'data-engineering', 'ml-ai', 'quant')),
  level text check (level in ('internship', 'entry', 'mid', 'senior')),
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  closed_at timestamptz,                     -- set when a refresh no longer finds the job
  check (closed_at is null or closed_at >= first_seen_at)
);
create index jobs_open_idx on public.jobs (employer_key) where closed_at is null;
create index jobs_board_id_idx on public.jobs (board_id);

create table public.worker_runs (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('load', 'discovery', 'refresh')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  boards_checked integer not null default 0,
  jobs_seen integer not null default 0,
  jobs_opened integer not null default 0,
  jobs_closed integer not null default 0,
  errors integer not null default 0,
  note text not null default ''
);
create index worker_runs_finished_idx on public.worker_runs (kind, finished_at desc);

-- Anyone can read the public data; nobody but service_role can change it.
do $$
declare t text;
begin
  foreach t in array array['employers', 'filings', 'boards', 'jobs', 'worker_runs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from anon, authenticated, public', t);
    execute format('grant select on table public.%I to anon, authenticated', t);
    execute format('create policy "Anyone can read %s" on public.%I for select to anon, authenticated using (true)', t, t);
  end loop;
end $$;

-- ── Per person: the tracker ─────────────────────────────────────────────────

create table public.saved_jobs (
  user_id text not null default auth.jwt()->>'sub',
  job_id text not null references public.jobs (id) on delete cascade,
  status text not null default 'saved' check (status in ('saved', 'applied')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, job_id)              -- also the index the policies filter on
);

alter table public.saved_jobs enable row level security;

-- Signed-in users only, never anon, and only select/insert/update/delete:
-- TRUNCATE ignores row-level security (lesson from A4).
revoke all on table public.saved_jobs from anon, authenticated, public;
grant select, insert, update, delete on table public.saved_jobs to authenticated;

create policy "Users can read their own saved jobs"
  on public.saved_jobs for select to authenticated
  using ((select auth.jwt()->>'sub') = user_id);

create policy "Users can save jobs for themselves"
  on public.saved_jobs for insert to authenticated
  with check ((select auth.jwt()->>'sub') = user_id);

create policy "Users can change their own saved jobs"
  on public.saved_jobs for update to authenticated
  using ((select auth.jwt()->>'sub') = user_id)
  with check ((select auth.jwt()->>'sub') = user_id);

create policy "Users can remove their own saved jobs"
  on public.saved_jobs for delete to authenticated
  using ((select auth.jwt()->>'sub') = user_id);
