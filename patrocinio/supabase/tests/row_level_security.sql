-- Row-level security test. Paste into Supabase's SQL Editor and Run.
-- It acts as two signed-in people (A and B) and as a signed-out visitor, the
-- way requests arrive from the app (Clerk's user id in the JWT's "sub"), and
-- stops with "FAIL: …" at the first rule that doesn't hold. Everything runs in
-- one transaction that is rolled back, so it leaves no rows behind.
-- Expected result: one row, "PASS: …".

begin;

-- A real job to save.
select set_config('test.job_id', (select id from public.jobs limit 1), true);

-- ── Person A saves a job ──
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"test_user_a","role":"authenticated"}', true);
insert into public.saved_jobs (job_id) values (current_setting('test.job_id'));
do $$ begin
  if (select count(*) from public.saved_jobs) <> 1 then raise exception 'FAIL: A should see their 1 saved job'; end if;
  if (select user_id from public.saved_jobs) <> 'test_user_a' then raise exception 'FAIL: the row should belong to A'; end if;
end $$;

-- ── Person B can't see, change, remove, or forge A's row ──
select set_config('request.jwt.claims', '{"sub":"test_user_b","role":"authenticated"}', true);
do $$ begin
  if (select count(*) from public.saved_jobs) <> 0 then raise exception 'FAIL: B can see A''s saved jobs'; end if;
end $$;
update public.saved_jobs set status = 'applied' where job_id = current_setting('test.job_id');  -- should touch 0 rows
delete from public.saved_jobs where job_id = current_setting('test.job_id');                    -- should touch 0 rows
do $$ begin
  begin
    insert into public.saved_jobs (user_id, job_id) values ('test_user_a', current_setting('test.job_id'));
    raise exception 'FAIL: B saved a job in A''s name';
  exception when insufficient_privilege then null;  -- 42501: blocked by the policy, as it should be
  end;
end $$;

-- ── A's row is unchanged ──
select set_config('request.jwt.claims', '{"sub":"test_user_a","role":"authenticated"}', true);
do $$ begin
  if (select count(*) from public.saved_jobs) <> 1 then raise exception 'FAIL: B removed A''s saved job'; end if;
  if (select status from public.saved_jobs) <> 'saved' then raise exception 'FAIL: B changed A''s saved job'; end if;
end $$;

-- ── Signed-in people can read the public data but not change it ──
do $$ begin
  if (select count(*) from public.jobs) = 0 then raise exception 'FAIL: signed-in people should read jobs'; end if;
  begin
    update public.jobs set title = 'x' where false;
    raise exception 'FAIL: signed-in people can change jobs';
  exception when insufficient_privilege then null;
  end;
end $$;

-- ── A signed-out visitor can't touch saved jobs at all ──
reset role;
set local role anon;
do $$ begin
  begin
    perform 1 from public.saved_jobs;
    raise exception 'FAIL: signed-out visitors can read saved_jobs';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.employers where false;
    raise exception 'FAIL: signed-out visitors can delete employers';
  exception when insufficient_privilege then null;
  end;
end $$;

-- ── Debug columns stay private (security review, Nov 29) ──
do $$ begin
  perform service, slug, active from public.boards limit 1;   -- what the page reads: allowed
  perform kind, finished_at from public.worker_runs limit 1;  -- allowed
  begin
    perform last_error from public.boards limit 1;
    raise exception 'FAIL: signed-out visitors can read boards.last_error';
  exception when insufficient_privilege then null;
  end;
  begin
    perform note from public.worker_runs limit 1;
    raise exception 'FAIL: signed-out visitors can read worker_runs.note';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;
select 'PASS: A and B only reach their own saved jobs, nobody but the server can change the public data, and debug columns are private' as result;

rollback;
