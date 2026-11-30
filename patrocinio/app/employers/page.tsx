import type { Metadata } from "next";
import Employers from "@/components/Employers";
import { buildPage } from "@/lib/results";

export const metadata: Metadata = { title: "Employers" };
export const revalidate = 3600;

export default async function EmployersPage() {
  const { allEmployers } = await buildPage();
  return (
    <>
      <h1 className="font-display text-3xl text-accent sm:text-4xl">Employers that filed for visas</h1>
      <p className="mt-1 text-muted">
        Every employer that filed for a data role in Chicago between Oct 2024 and Sep 2025, with or without open jobs we can see.
      </p>
      <Employers employers={allEmployers} />
    </>
  );
}
