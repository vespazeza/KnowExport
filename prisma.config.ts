import { defineConfig } from 'prisma/config'
import { config as loadEnv } from 'dotenv'

loadEnv()

export default defineConfig({
  schema: 'prisma/schema.prisma',
  datasource: {
    // Plain process.env (not the branded `env()` helper) on purpose: this
    // file is also evaluated during `prisma generate` in the Docker build
    // stage, where no `.env` exists yet and no real DB connection is
    // needed — `env()` throws if the variable is unset, this does not.
    url: process.env.DATABASE_URL ?? '',
  },
  migrations: {
    seed: 'tsx prisma/seed.ts',
  },
})
