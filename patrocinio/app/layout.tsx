import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Patrocinio",
  description: "Data jobs in Chicago at employers that file visas, and a tracker for the ones you apply to.",
};

// Clerk's sign-in pop-up and account menu, in the site's colors (globals.css).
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
        <ClerkProvider appearance={appearance}>{children}</ClerkProvider>
      </body>
    </html>
  );
}
