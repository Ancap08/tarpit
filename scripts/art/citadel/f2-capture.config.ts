// Citadel finishing batch, step F2: the review stills of levels 31 to 35 in the
// 3D look (f2Capture.spec.ts). Not part of the game's test suite: run it by hand
// against a preview server of the build to capture,
//   npm run build && npm run preview -- --port 4190 --strictPort
//   PW_PORT=4190 OUT=<folder> TAG=after npx playwright test -c scripts/art/citadel/f2-capture.config.ts --retries=0
// MODE=busy writes the frame-time readout of a busy wave on the phone layouts instead.
import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.PW_PORT ?? 4190);

export default defineConfig({
  testDir: '.',
  testMatch: /f2Capture\.spec\.ts$/,
  workers: 1,
  timeout: 300_000,
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: `http://localhost:${PORT}`,
    launchOptions: { args: ['--use-angle=metal', '--enable-gpu', ...(process.env.UNLOCK ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : [])] },
  },
});
