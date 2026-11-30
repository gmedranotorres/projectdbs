// The daily refresh, called by Vercel Cron (vercel.json). Vercel sends
// "Authorization: Bearer <CRON_SECRET>"; anything else gets a 401, so nobody
// else can make the app hammer the job boards or write to the database.

import { timingSafeEqual } from "node:crypto";
import { revalidatePath } from "next/cache";
import { serviceDb } from "@/lib/db";
import { refreshJobs } from "@/lib/refresh";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorized(header: string | null): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || !header) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const given = Buffer.from(header);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function GET(request: Request) {
  if (!authorized(request.headers.get("authorization"))) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  try {
    const result = await refreshJobs(serviceDb(), "refresh");
    revalidatePath("/", "layout"); // every tab
    return Response.json(result);
  } catch (e) {
    console.error("refresh failed", e);
    return Response.json({ error: "refresh failed" }, { status: 500 });
  }
}
