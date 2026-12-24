import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  output: "standalone",
  // Isolated by Playwright's webServer env so an e2e `next build` never
  // writes into the same .next/ a live `next dev` is watching — a
  // concurrent build there has corrupted the dev server's Turbopack cache
  // before. Defaults to the normal '.next' for every other command.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // The spec caps each upload at 50MB and a single Add-screen submission
  // can include several files at once — raise Next's Server Action body
  // limit well above the default 1MB. Still experimental.serverActions in
  // Next 16, per node_modules/next/dist/docs/app/guides/server-actions.md
  // (not promoted to a top-level key, despite how the .d.ts reads at a
  // skim — confirmed against the actual build error + the shipped docs).
  experimental: {
    serverActions: {
      bodySizeLimit: "200mb",
    },
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
