import { defineConfig } from 'vitest/config'

export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 1600 },
  test: { include: ['tests/unit/**/*.test.ts'], testTimeout: 120_000, maxWorkers: 4 },
})
