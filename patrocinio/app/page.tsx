import Explorer from "@/components/Explorer";
import { buildPage } from "@/lib/results";

// Rebuilt at most hourly, and right after each daily refresh (revalidatePath in app/api/refresh).
export const revalidate = 3600;

// The Jobs tab, the home page.
export default async function JobsPage() {
  const { jobs, hiring, stats } = await buildPage();
  return <Explorer jobs={jobs} hiring={hiring} stats={stats} />;
}
