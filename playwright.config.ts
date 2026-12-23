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
  },
})
