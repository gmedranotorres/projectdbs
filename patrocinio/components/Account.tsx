"use client";

import { UserButton } from "@clerk/nextjs";
import { LogIn } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signInHref, useSavedJobs } from "@/components/SavedJobs";

// The header's corner: Sign in (back to this page afterwards), or the account menu.
export default function Account() {
  const { signedIn, authLoaded } = useSavedJobs();
  const path = usePathname();
  if (!authLoaded) return <div className="size-9" />;
  if (signedIn) return <div className="shrink-0 pt-1"><UserButton /></div>;
  if (path.startsWith("/sign-in") || path.startsWith("/sign-up")) return null; // already there
  return (
    <Link
      href={signInHref(path)}
      className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border border-aqua px-3 text-sm font-semibold text-hero-ink hover:bg-white/10"
    >
      <LogIn aria-hidden className="size-4" /> Sign in
    </Link>
  );
}
