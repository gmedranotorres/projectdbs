import { SignUp } from "@clerk/nextjs";
import type { Metadata } from "next";
import { Suspense } from "react";
import { safeBackPath } from "@/lib/redirect";

export const metadata: Metadata = { title: "Create an account" };

export default async function SignUpPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const back = safeBackPath((await searchParams).redirect_url); // only a page on this site (lib/redirect.ts)
  return (
    <div className="flex justify-center">
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <SignUp forceRedirectUrl={back} signInForceRedirectUrl={back} signInUrl={`/sign-in?redirect_url=${encodeURIComponent(back)}`} />
      </Suspense>
    </div>
  );
}
