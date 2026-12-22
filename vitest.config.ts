import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { config } from 'dotenv'

config()

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./tests/setup.ts'],
    exclude: ['**/node_modules/**', '**/tests/e2e/**', '**/.claude/**'],
    // Integration test files share one real Postgres instance and each
    // does a global deleteMany+reseed in beforeEach (schema.test.ts,
    // items.test.ts). Running files in parallel races those cleanups
    // against each other's assertions. Correctness over speed here.
    fileParallelism: false,
  },
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
})
