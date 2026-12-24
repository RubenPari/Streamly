import path from 'node:path';
import { defineConfig, devices } from '@playwright/test';

const rootDir = __dirname;
const clientDir = path.join(rootDir, '..', 'client');
const serverDir = path.join(rootDir, '..', 'server');

// Explicitly inherit the parent environment: webServer `env` replaces it when provided.
const inheritedEnv = Object.fromEntries(
  Object.entries(process.env).filter((entry): entry is [string, string] => entry[1] !== undefined),
);

/**
 * E2E runs against a deterministic local stack:
 *   mock TMDB (Bun, port 4011) -> Elysia API (port 3000) -> Angular dev server (port 4200).
 * No network, no TMDB key, no Render cold start.
 */
export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  workers: process.env['CI'] ? 1 : undefined,
  reporter: process.env['CI'] ? [['list'], ['html', { open: 'never' }]] : 'list',
  timeout: 45_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: 'http://localhost:4200',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      name: 'mock-tmdb',
      command: 'bun mock-tmdb.ts',
      cwd: rootDir,
      url: 'http://127.0.0.1:4011/health',
      reuseExistingServer: false,
      timeout: 30_000,
      stdout: 'ignore',
      stderr: 'pipe',
    },
    {
      name: 'api',
      command: 'bun src/index.ts',
      cwd: serverDir,
      url: 'http://127.0.0.1:3000/api/health',
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        ...inheritedEnv,
        PORT: '3000',
        TMDB_BASE_URL: 'http://127.0.0.1:4011',
        TMDB_API_KEY: 'e2e-test-key',
        CORS_ORIGIN: 'http://localhost:4200',
      },
      stdout: 'ignore',
      stderr: 'pipe',
    },
    {
      name: 'client',
      command: 'npm start -- --port 4200',
      cwd: clientDir,
      url: 'http://localhost:4200',
      reuseExistingServer: false,
      timeout: 180_000,
      stdout: 'ignore',
      stderr: 'pipe',
    },
  ],
});
