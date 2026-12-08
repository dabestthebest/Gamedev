import { defineConfig } from 'vitest/config';

const projects = [
  { name: 'unit', timeout: 5000 },
  { name: 'property', timeout: 60000 },
  { name: 'acceptance', timeout: 5000 },
  { name: 'determinism', timeout: 120000 },
  { name: 'golden', timeout: 120000 },
];

export default defineConfig({
  test: {
    projects: projects.map(({ name, timeout }) => ({
      test: {
        name,
        environment: 'node',
        include: [`tests/${name}/**/*.test.ts`],
        testTimeout: timeout,
        retry: 0,
      },
    })),
  },
});
