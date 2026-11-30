"use client";

import { useAuth } from "@clerk/nextjs";
import { createClient } from "@supabase/supabase-js";
import { useMemo } from "react";

// Supabase in the browser, signed in as the Clerk user (the pattern from A5).
// Only the public key, never the secret one. Every request carries Clerk's
// token, so row-level security sees the Clerk user id as auth.jwt()->>'sub'
// and lets each person reach only their own saved_jobs rows.
export function useSupabase() {
  const { getToken } = useAuth();
  return useMemo(
    () =>
      createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
        accessToken: async () => (typeof window === "undefined" ? null : ((await getToken()) ?? null)),
      }),
    [getToken],
  );
}
