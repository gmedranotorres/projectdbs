"use client";

import { Bookmark, Briefcase, Building2, Info } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSavedJobs } from "@/components/SavedJobs";

// The menu both v2 testers asked for: one tab per task, each its own page.
// Sticks to the top while scrolling. On a phone: icon over a short label.
const TABS = [
  { href: "/", label: "Jobs", icon: Briefcase },
  { href: "/my-jobs", label: "My jobs", icon: Bookmark },
  { href: "/employers", label: "Employers", icon: Building2 },
  { href: "/about", label: "About", icon: Info },
];

export default function Tabs() {
  const path = usePathname();
  const { items, signedIn } = useSavedJobs();
  return (
    <nav aria-label="Sections" className="sticky top-0 z-20 border-b border-line bg-surface/95 backdrop-blur">
      <ul className="mx-auto grid max-w-3xl grid-cols-4 px-2 sm:flex sm:gap-2 sm:px-4">
        {TABS.map(({ href, label, icon: Icon }) => {
          const on = href === "/" ? path === "/" : path.startsWith(href);
          const count = href === "/my-jobs" && signedIn && items.length > 0 ? items.length : null;
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={on ? "page" : undefined}
                className={`flex min-h-12 flex-col items-center justify-center gap-0.5 border-b-2 px-2 text-xs font-semibold sm:flex-row sm:gap-2 sm:px-3 sm:text-sm ${
                  on ? "border-accent text-accent" : "border-transparent text-muted hover:text-ink"
                }`}
              >
                <Icon aria-hidden className="size-5 sm:size-4" />
                <span>
                  {label}
                  {count !== null && <span className="ml-1 rounded-full bg-accent-soft px-1.5 text-accent">{count}</span>}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
