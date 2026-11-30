import { clerkMiddleware } from "@clerk/nextjs/server";

// Everything in Patrocinio is public: the job list needs no account. Clerk runs
// on every request only so a signed-in person is known (for "My jobs"). Saved
// jobs are protected by row-level security in Supabase, not by hiding pages.
export default clerkMiddleware();

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
