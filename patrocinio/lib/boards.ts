// Public job boards: Greenhouse, Lever and Ashby all list a company's open
// jobs through a free API with no key. Used by the discovery script
// (scripts/discover_boards.ts) and the daily refresh (lib/refresh.ts).

import { canPrefixMatch } from "./match.ts";
import { normalizeName } from "./normalize.ts";

export type Service = "greenhouse" | "lever" | "ashby";
export const SERVICES: Service[] = ["greenhouse", "lever", "ashby"];

export type BoardJob = { id: string; title: string; location: string; url: string; published: string };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// 404 means "no such board" (null). Anything else that fails throws, so callers
// never mistake a timeout or "too many requests" for a board that's gone.
// Greenhouse answers 429 when asked too fast (Nov 29: two discovery runs in a
// row): wait as long as it asks (Retry-After), or 1s, 2s, 4s, and try again.
async function getJson(url: string): Promise<unknown | null> {
  for (let attempt = 0; ; attempt++) {
    let res: Response;
    try {
      res = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(15000), cache: "no-store" });
    } catch (e) {
      throw new Error(`${url.split("?")[0]} failed: ${e instanceof Error ? e.message : e}`);
    }
    if (res.status === 404) return null;
    if (res.ok) return await res.json();
    if ((res.status === 429 || res.status >= 500) && attempt < 3) {
      const retryAfter = Number(res.headers.get("retry-after"));
      await sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter, 30) * 1000 : 1000 * 2 ** attempt);
      continue;
    }
    throw new Error(`${url.split("?")[0]} failed: ${res.status}`);
  }
}

// Returns null when the board doesn't exist, the board's jobs otherwise. Throws on network errors.
export async function fetchBoardJobs(service: Service, slug: string): Promise<BoardJob[] | null> {
  if (!/^[a-z0-9-]+$/.test(slug)) return null; // slugs come from normalized names; never build other URLs
  if (service === "greenhouse") {
    const d = (await getJson(`https://boards-api.greenhouse.io/v1/boards/${slug}/jobs`)) as
      | { jobs: { id: number; title: string; location?: { name: string }; absolute_url: string; first_published?: string; updated_at?: string }[] }
      | null;
    return d?.jobs?.map((j) => ({
      id: `greenhouse:${j.id}`, title: j.title, location: j.location?.name ?? "", url: j.absolute_url,
      published: (j.first_published ?? j.updated_at ?? "").slice(0, 10),
    })) ?? null;
  }
  if (service === "lever") {
    const d = (await getJson(`https://api.lever.co/v0/postings/${slug}?mode=json`)) as
      | { id: string; text: string; categories?: { location?: string; allLocations?: string[] }; hostedUrl: string; createdAt?: number }[]
      | null;
    return Array.isArray(d) ? d.map((j) => ({
      id: `lever:${j.id}`, title: j.text,
      location: [j.categories?.location, ...(j.categories?.allLocations ?? [])].filter(Boolean).join("; "),
      url: j.hostedUrl, published: j.createdAt ? new Date(j.createdAt).toISOString().slice(0, 10) : "",
    })) : null;
  }
  const d = (await getJson(`https://api.ashbyhq.com/posting-api/job-board/${slug}`)) as
    | { jobs: { id: string; title: string; location?: string; secondaryLocations?: { location: string }[]; jobUrl: string; publishedAt?: string; isListed?: boolean }[] }
    | null;
  return d?.jobs?.filter((j) => j.isListed !== false).map((j) => ({
    id: `ashby:${j.id}`, title: j.title,
    location: [j.location, ...(j.secondaryLocations ?? []).map((s) => s.location)].filter(Boolean).join("; "),
    url: j.jobUrl, published: (j.publishedAt ?? "").slice(0, 10),
  })) ?? null;
}

// Only Greenhouse reports the company's name for a board.
export async function fetchBoardName(service: Service, slug: string): Promise<string | null> {
  if (service !== "greenhouse" || !/^[a-z0-9-]+$/.test(slug)) return null;
  const d = (await getJson(`https://boards-api.greenhouse.io/v1/boards/${slug}`).catch(() => null)) as { name?: string } | null;
  return d?.name ?? null;
}

// Board names to try for an employer. Full-name slugs are "exact"; a first-word
// slug is a "prefix" guess, only tried for distinctive first words.
export function slugsFor(key: string): { slug: string; foundBy: "exact" | "prefix" }[] {
  const words = key.toLowerCase().split(" ");
  const out: { slug: string; foundBy: "exact" | "prefix" }[] = [
    { slug: words.join(""), foundBy: "exact" },
    { slug: words.join("-"), foundBy: "exact" },
  ];
  if (words.length > 1 && words[0].length >= 5 && canPrefixMatch(words[0].toUpperCase())) {
    out.push({ slug: words[0], foundBy: "prefix" });
  }
  return out.filter((s, i, a) => a.findIndex((t) => t.slug === s.slug) === i);
}

// Is this board the employer's? A full-name guess is trusted unless the board
// reports a different company. A first-word guess needs the board to report
// the employer's full name ("chime" -> "Chime Financial, Inc"), so a board
// called "charles" is not Charles Schwab's, and Lever/Ashby first-word guesses
// (no name to check) are not accepted.
export function verifyBoard(employerKey: string, foundBy: "exact" | "prefix", boardName: string | null): boolean {
  if (!boardName) return foundBy === "exact";
  const name = normalizeName(boardName);
  if (name === employerKey) return true;
  const longer = name.length > employerKey.length ? name : employerKey;
  const shorter = longer === name ? employerKey : name;
  const sharesStart = longer.startsWith(shorter + " ");
  if (foundBy === "exact") return sharesStart || name.split(" ")[0] === employerKey.split(" ")[0];
  return sharesStart && shorter.includes(" "); // at least two words in common
}

export const CHICAGO = /chicago/i;
