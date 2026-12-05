import { defineConfig } from '@playwright/test';

const port = 43173;
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: './test',
  testMatch:
    process.env.GAMEHUB_LIVE_AUTH === '1'
      ? '**/auth.e2e.spec.ts'
      : '**/routes.spec.ts',
  use: {
    baseURL,
    trace: 'retain-on-failure',
    launchOptions: process.env.GAMEHUB_CHROMIUM
      ? { executablePath: process.env.GAMEHUB_CHROMIUM }
      : undefined,
  },
  webServer: {
    command: `npm run preview -- --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL,
    timeout: 30_000,
    reuseExistingServer: false,
  },
});
