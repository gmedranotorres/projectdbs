// Supabase clients. Two kinds, on purpose:
//   publicDb()  the anon key: reads the public tables, which row-level security
//               allows for everyone. Safe in the page.
//   serviceDb() the service-role key: bypasses row-level security to write the
//               public tables. Only for the loader, discovery and the refresh
//               route, all server side. Never import it into a client component.

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

function need(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set. Add it to .env.local and to Vercel's environment variables.`);
  return v;
}

export function publicDb(): SupabaseClient {
  return createClient(need("NEXT_PUBLIC_SUPABASE_URL"), need("NEXT_PUBLIC_SUPABASE_ANON_KEY"), {
    auth: { persistSession: false },
  });
}

export function serviceDb(): SupabaseClient {
  if (typeof window !== "undefined") throw new Error("serviceDb() must never run in the browser");
  return createClient(need("NEXT_PUBLIC_SUPABASE_URL"), need("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false },
  });
}

// Runs tasks with at most `limit` in flight, to stay polite to the job-board APIs.
export async function pool<T>(tasks: (() => Promise<T>)[], limit: number): Promise<T[]> {
  const results: T[] = [];
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, tasks.length) }, async () => {
    while (next < tasks.length) { const i = next++; results[i] = await tasks[i](); }
  }));
  return results;
}
