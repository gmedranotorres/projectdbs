-- New Supabase projects no longer grant table privileges to the API roles by
-- default, so the server's secret key (service_role) got "permission denied for
-- table worker_runs" on the first load (Nov 29). Grant it explicitly: it's the
-- only role that writes the public tables (loader, discovery, daily refresh).
-- It's server-side only; anon and authenticated keep the read-only grants from
-- the first migration.

grant usage on schema public to service_role;

grant select, insert, update, delete
  on table public.employers, public.filings, public.boards, public.jobs, public.worker_runs, public.saved_jobs
  to service_role;

grant usage, select on all sequences in schema public to service_role;

-- anon and authenticated need the schema too, to reach the tables they can read.
grant usage on schema public to anon, authenticated;
