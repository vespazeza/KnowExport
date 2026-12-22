import { defineConfig } from '@playwright/test'
import { config } from 'dotenv'

config()

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  use: {
    baseURL: 'http://localhost:3100',
  },
  webServer: {
    command: 'npm run build && npm run start -- -p 3100',
    url: 'http://localhost:3100/login',
    timeout: 180_000,
    reuseExistingServer: !process.env.CI,
  },
})
