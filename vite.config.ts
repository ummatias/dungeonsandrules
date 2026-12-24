import { defineConfig } from 'vitest/config'

export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 2200 },
  test: { include: ['tests/unit/**/*.test.ts'], testTimeout: 120_000, maxWorkers: 5 },
})
