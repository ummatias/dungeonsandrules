import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 45_000,
  fullyParallel: true,
  workers: 3,
  use: {
    baseURL: 'http://localhost:5188',
    viewport: { width: 1280, height: 800 },
    reducedMotion: 'reduce',
    launchOptions: { args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] },
  },
  // Waits for Vite's own message. Probing the port hangs under WSL's mirrored networking, where unused ports never refuse.
  webServer: {
    command: 'node node_modules/vite/bin/vite.js --port 5188 --strictPort',
    wait: { stdout: /ready in/ },
  },
})
