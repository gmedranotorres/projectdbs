import type { Metadata } from "next";
import { MyJobs } from "@/components/SavedJobs";

export const metadata: Metadata = { title: "My jobs" };

export default function MyJobsPage() {
  return (
    <>
      <h1 className="font-display text-3xl text-accent sm:text-4xl">My jobs</h1>
      <MyJobs />
    </>
  );
}
