-- Security review (Nov 29): the public key is in the page, as intended, so
-- anyone can query the readable tables directly. That included debug columns:
-- boards.last_error (error text and API URLs) and worker_runs.note. Nothing
-- secret is in them today, but anything written there later would be public.
-- Keep table-wide reading for employers, filings and jobs; for boards and
-- worker_runs, grant back only the columns the page reads (lib/results.ts).
-- service_role (the server) keeps full access for the loader and the refresh.

revoke select on table public.boards, public.worker_runs from anon, authenticated;

grant select (id, employer_key, service, slug, found_by, active)
  on table public.boards to anon, authenticated;

grant select (kind, finished_at)
  on table public.worker_runs to anon, authenticated;
