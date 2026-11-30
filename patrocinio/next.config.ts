import type { NextConfig } from "next";

// Security headers on every page (security review, Nov 29):
// - frame-ancestors 'none' / X-Frame-Options DENY: no other site can show
//   Patrocinio in a hidden frame and trick a signed-in person into clicking
//   Save or Remove (clickjacking).
// - nosniff, and a referrer policy that doesn't send full addresses elsewhere.
// A full Content-Security-Policy waits until after the fair: Clerk needs
// specific script and frame sources, and getting them wrong breaks sign-in.
const securityHeaders = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
];

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
