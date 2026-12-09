// Citadel step C5: the review captures (c5Capture.spec.ts). Not part of the
// game's test suite: run it by hand against a preview server of this checkout,
//   npm run build && npm run preview -- --port 4173 --strictPort
//   OUT=docs/review/citadel-c5/capture npx playwright test -c scripts/art/citadel/c5-capture.config.ts
import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.PW_PORT ?? 4173);

export default defineConfig({
  testDir: '.',
  testMatch: /c5Capture\.spec\.ts$/,
  workers: 1,
  timeout: 300_000,
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: `http://localhost:${PORT}`,
    launchOptions: { args: ['--use-angle=metal', '--enable-gpu'] },
  },
});
