import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Playwright's e2e production build uses its own distDir (see
    // next.config.ts's NEXT_DIST_DIR) so it never collides with a live
    // `next dev`'s .next/ — eslint-config-next's default ignores only
    // know about the standard name, so this one needs listing explicitly.
    ".next-e2e/**",
    // Vendored design export (minified bundles) and this plan's scratch
    // workspace — neither is first-party source.
    "design/**",
    ".superpowers/**",
  ]),
  {
    // Test-only mocks legitimately reshape Prisma clients into partial
    // fakes; `tsconfig.json` already excludes `tests/**` from the app's
    // own type-check for the same reason.
    files: ["tests/**/*.ts", "tests/**/*.tsx"],
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
    },
  },
]);

export default eslintConfig;
