import { SignIn } from "@clerk/nextjs";
import type { Metadata } from "next";
import { Suspense } from "react";
import { safeBackPath } from "@/lib/redirect";

export const metadata: Metadata = { title: "Sign in" };

// Its own page, not a pop-up: a tester got stuck in the pop-up after a wrong password.
export default async function SignInPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const back = safeBackPath((await searchParams).redirect_url); // only a page on this site (lib/redirect.ts)
  return (
    <div className="flex justify-center">
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <SignIn forceRedirectUrl={back} signUpForceRedirectUrl={back} signUpUrl={`/sign-up?redirect_url=${encodeURIComponent(back)}`} />
      </Suspense>
    </div>
  );
}
