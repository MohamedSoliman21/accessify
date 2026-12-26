import { defineConfig } from 'vitest/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

const packageNames = [
  'core',
  'profiles',
  'browser-adapters',
  'storage',
  'visual-engine',
  'reading-engine',
  'keyboard-engine',
  'screen-reader-assistant',
  'scanner',
  'accessibility-engine',
];

const alias = Object.fromEntries(
  packageNames.map((name) => [
    `@accessify/${name}`,
    path.resolve(rootDir, `packages/${name}/src/index.ts`),
  ])
);

export default defineConfig({
  resolve: {
    alias,
  },
  test: {
    globals: true,
    environment: 'jsdom',
    include: [
      'packages/*/tests/**/*.test.ts',
      'apps/extension/tests/**/*.test.{ts,tsx}',
      'tests/integration/**/*.test.ts',
      'tests/regression/**/*.test.ts',
      'tests/performance/**/*.test.ts',
    ],
    exclude: ['tests/browser/**', 'tests/accessibility/**', '**/node_modules/**'],
    testTimeout: 15000,
    hookTimeout: 15000,
  },
});
