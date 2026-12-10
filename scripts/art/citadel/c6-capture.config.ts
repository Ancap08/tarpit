// Citadel step C6: the review captures and recordings (c6Capture.spec.ts). Not
// part of the game's test suite: run it by hand against a preview server,
//   npm run build && npm run preview -- --port 4173 --strictPort
//   MODE=stills OUT=<folder> npx playwright test -c scripts/art/citadel/c6-capture.config.ts
import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.PW_PORT ?? 4173);

export default defineConfig({
  testDir: '.',
  testMatch: /c6Capture\.spec\.ts$/,
  workers: 1,
  timeout: 300_000,
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: `http://localhost:${PORT}`,
    launchOptions: { args: ['--use-angle=metal', '--enable-gpu'] },
  },
});
