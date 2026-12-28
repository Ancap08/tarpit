import { defineConfig } from '@playwright/test';
import config from '../../playwright.config';

// npm run test:chapters builds into dist-chapters before starting this server.
const port = Number(process.env.PW_PORT ?? 4173);
export default defineConfig({
  testDir: '.', timeout: 180_000, workers: 2,
  forbidOnly: config.forbidOnly,
  use: { ...config.use, actionTimeout: 15_000, trace: 'retain-on-failure' },
  projects: config.projects!.filter(project => project.name === 'chromium' || project.name === 'phone'),
  webServer: {
    cwd: process.cwd(),
    command: `npm run preview:chapters -- --port ${port} --strictPort`,
    url: `http://localhost:${port}`,
    reuseExistingServer: false,
  },
});
