import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import Header from "@/components/Header";
import { SavedJobsProvider } from "@/components/SavedJobs";
import Tabs from "@/components/Tabs";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Patrocinio", template: "%s · Patrocinio" },
  description: "Data jobs in Chicago at employers that file visas, and a tracker for the ones you apply to.",
};

// Clerk's sign-in and account menu, in the site's colors (globals.css).
const appearance = {
  variables: {
    colorPrimary: "#0e7c74",
    colorForeground: "#0b2236",
    colorMutedForeground: "#4a5f6e",
    colorBackground: "#ffffff",
    colorInput: "#ffffff",
    colorInputForeground: "#0b2236",
    colorBorder: "#b9cfd2",
    fontFamily: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif",
    borderRadius: "0.75rem",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <ClerkProvider appearance={appearance} signInUrl="/sign-in" signUpUrl="/sign-up">
          <SavedJobsProvider>
            <Header />
            <Tabs />
            <main className="mx-auto max-w-3xl px-4 pb-20 pt-6 sm:pt-8">{children}</main>
            <footer className="mx-auto max-w-3xl px-4 pb-10">
              <p className="border-t border-line pt-4 text-[0.9375rem] text-muted">
                Not legal advice. Built for international students in MPCS 51238, Autumn 2026.
              </p>
            </footer>
          </SavedJobsProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}
