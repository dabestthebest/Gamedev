import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  testMatch: '**/*.spec.ts',
  retries: 1,
  use: { ...devices['Desktop Chrome'], trace: 'retain-on-failure' },
  projects: [
    {
      name: 'production',
      testMatch: '**/smoke.spec.ts',
      use: { baseURL: 'http://localhost:4173' },
    },
    { name: 'fixture', testIgnore: '**/smoke.spec.ts', use: { baseURL: 'http://localhost:4174' } },
  ],
  webServer: [
    { command: 'npm run preview', url: 'http://localhost:4173' },
    { command: 'npm run preview:e2e', url: 'http://localhost:4174' },
  ],
});
