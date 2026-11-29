// Which filings count. What makes a filing a data role is in lib/families.ts,
// shared with the job posts, so both sides use the same rules.

import { familyOfFiling } from "./families.ts";

// Certified, or certified and later withdrawn: either way the employer meant to hire.
export const COUNTED_STATUSES = new Set(["Certified", "Certified - Withdrawn"]);

export function isDataRole(socCode: string, jobTitle: string): boolean {
  return familyOfFiling(jobTitle, socCode) !== null;
}
