import { defineConfig } from '@playwright/test'
import { config } from 'dotenv'

config()

// Runs against its own port and its own database (see .env's
// DATABASE_URL) — never the shared dev server on 3100, since this suite
// resets the database on every run.
const port = process.env.E2E_PORT ?? '3101'

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  use: {
    baseURL: `http://localhost:${port}`,
  },
  webServer: {
    command: `npm run build && npm run start -- -p ${port}`,
    url: `http://localhost:${port}/login`,
    timeout: 180_000,
    reuseExistingServer: false,
    // Separate build output dir so this build can run alongside a live
    // `next dev` (e.g. port 3100) without the two writing to the same
    // .next/ and corrupting each other's cache.
    env: { NEXT_DIST_DIR: '.next-e2e' },
  },
})
