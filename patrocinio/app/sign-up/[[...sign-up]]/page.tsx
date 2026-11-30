import { SignUp } from "@clerk/nextjs";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Create an account" };

function backTo(raw: string | string[] | undefined) {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return v && v.startsWith("/") && !v.startsWith("//") ? v : "/";
}

export default async function SignUpPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const back = backTo((await searchParams).redirect_url);
  return (
    <div className="flex justify-center">
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <SignUp forceRedirectUrl={back} signInForceRedirectUrl={back} signInUrl={`/sign-in?redirect_url=${encodeURIComponent(back)}`} />
      </Suspense>
    </div>
  );
}
