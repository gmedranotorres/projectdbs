import { SignIn } from "@clerk/nextjs";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Sign in" };

// Only a path on this site: "/?save=…", never "https://elsewhere" or "//elsewhere".
function backTo(raw: string | string[] | undefined) {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return v && v.startsWith("/") && !v.startsWith("//") ? v : "/";
}

// Its own page, not a pop-up: a tester got stuck in the pop-up after a wrong password.
export default async function SignInPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const back = backTo((await searchParams).redirect_url);
  return (
    <div className="flex justify-center">
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <SignIn forceRedirectUrl={back} signUpForceRedirectUrl={back} signUpUrl={`/sign-up?redirect_url=${encodeURIComponent(back)}`} />
      </Suspense>
    </div>
  );
}
