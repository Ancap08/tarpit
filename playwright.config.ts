import { defineConfig, devices } from '@playwright/test';

/**
 * Preview server port. A second checkout runs with PW_PORT=4174 so two
 * worktrees never share a server (reuseExistingServer is off below).
 */
const PORT = Number(process.env.PW_PORT ?? 4173);

/** Release checks shared on desktop and both touch projects. */
const SHARED_SPECS = [/act-three-(open|restart)\.spec\.ts$/, /act-four-off\.spec\.ts$/, /owner-link\.spec\.ts$/, /device-font\.spec\.ts$/, /paper-pages\.spec\.ts$/];

/** Specs that run only in the phone project (milestone 32b): files ending -phone.spec.ts. */
const PHONE_SPECS = [/-phone\.spec\.ts$/];

/** Specs that run only in the tablet project (and never on the desktop one). */
const TABLET_SPECS = [/touch\.spec\.ts$/, /touch-drag\.spec\.ts$/, /touch-verifier\.spec\.ts$/, /visual-tablet\.spec\.ts$/];

/**
 * Specs of the 3D look (?look=3d). They run in their own project, listed
 * first so they start first rather than after every other test.
 */
const LOOK3D_SPECS = [/look3d[^/]*\.spec\.ts$/];

/**
 * Draw the 3D look on the machine's GPU (Metal) on a Mac outside CI. Headless
 * Chromium otherwise draws WebGL in software (SwiftShader): about 8 cores and
 * 10 to 16 times slower per test (docs/review/test-audit). CI's Linux runner
 * has no GPU and keeps the software path, so both paths stay tested.
 * PW_GPU=0 forces software here, PW_GPU=1 forces the GPU flags.
 */
const GPU = process.env.PW_GPU ? process.env.PW_GPU === '1' : !process.env.CI && process.platform === 'darwin';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // CI retries a failure once only to record a trace (trace: 'on-first-retry');
  // a test that then passes is flaky and still fails the run.
  retries: process.env.CI ? 1 : 0,
  failOnFlakyTests: !!process.env.CI,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  // Baselines have no platform suffix: they are generated on CI (Linux) by
  // .github/workflows/update-snapshots.yml. Local runs skip pixel comparisons
  // because macOS renders text differently from CI Linux.
  snapshotPathTemplate: '{testDir}/__screenshots__/{testFileName}/{arg}{ext}',
  ignoreSnapshots: !process.env.CI,
  // On CI a missing baseline is a failure, not a silent write that the retry
  // then passes against. --update-snapshots on the command line overrides this.
  updateSnapshots: process.env.CI ? 'none' : 'missing',
  expect: { toHaveScreenshot: { maxDiffPixels: 100 } },
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'on-first-retry',
  },
  // ignoreSnapshots and updateSnapshots above apply to every project.
  projects: [
    {
      name: 'look3d',
      // Milestone 61a: every 3D spec. In software each page takes about 8
      // cores, so the project runs one test at a time with a longer limit; on
      // the GPU two at a time. look3d-phone.spec.ts sets the phone's viewport
      // and touch itself, to stay inside this project.
      testMatch: LOOK3D_SPECS,
      fullyParallel: false,
      workers: GPU ? 2 : 1,
      timeout: 120_000,
      use: {
        ...devices['Desktop Chrome'], viewport: { width: 960, height: 580 }, deviceScaleFactor: 1,
        ...(GPU ? { launchOptions: { args: ['--use-angle=metal', '--enable-gpu'] } } : {}),
      },
    },
    {
      name: 'chromium',
      // A 960x580 viewport makes the Scale.FIT canvas exactly 960x580 at
      // (0,0), so canvas coordinates from window.__tarpit.uiRects() are page
      // coordinates for page.mouse.click.
      testIgnore: [...TABLET_SPECS, ...PHONE_SPECS, ...LOOK3D_SPECS],
      use: { ...devices['Desktop Chrome'], viewport: { width: 960, height: 580 }, deviceScaleFactor: 1 },
    },
    {
      name: 'tablet',
      // iPad landscape (milestone 14): the canvas fits at 1024 / 960 with
      // letterboxing above and below; specs map canvas points to the page
      // with window.__tarpit.canvasToPage() and tap with page.touchscreen.
      testMatch: [...TABLET_SPECS, ...SHARED_SPECS],
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1024, height: 768 },
        deviceScaleFactor: 1,
        hasTouch: true,
        isMobile: true,
      },
    },
    {
      name: 'phone',
      // Milestone 32b: a 390 x 844 touch phone in portrait (iPhone size, a
      // mobile device scale factor). The portrait canvas (480 x 1194) fits at
      // 844 / 1194; specs map map points with cellToPage() and worldToPage()
      // and buttons with uiRects() and canvasToPage(). perf.spec.ts runs its
      // packed case here too.
      testMatch: [...PHONE_SPECS, ...SHARED_SPECS, /perf\.spec\.ts$/],
      testIgnore: LOOK3D_SPECS,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 3,
        hasTouch: true,
        isMobile: true,
      },
    },
  ],
  // Serve the production build so e2e tests what ships. The build (about a
  // second) runs first every time, so a run never tests a stale dist/.
  webServer: {
    command: `npm run build && npm run preview -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    // Never reuse: a server already on the port may be another checkout's
    // build. With --strictPort a busy port fails the run loudly.
    reuseExistingServer: false,
  },
});
