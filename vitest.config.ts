import path from 'node:path';
import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.ts';

// A fresh object per project: Vitest mutates `instances` while resolving projects.
const browser = () => ({
  enabled: true,
  headless: true,
  provider: playwright(),
  instances: [{ browser: 'chromium' as const }],
});

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      coverage: {
        provider: 'v8',
        include: ['src/**/*.{ts,tsx}'],
        exclude: ['src/**/*.stories.tsx', 'src/test/**'],
      },
      projects: [
        {
          // Pure logic (date and layout math): fast, runs in Node.
          extends: true,
          test: { name: 'unit', environment: 'node', include: ['src/**/*.test.ts'] },
        },
        {
          // Components: real Chromium, because a Gantt needs real layout and focus.
          extends: true,
          test: {
            name: 'browser',
            include: ['src/**/*.test.tsx'],
            setupFiles: ['src/test/setup.ts'],
            browser: browser(),
          },
        },
        {
          // Every story is rendered and checked with axe (addon-a11y, test: 'error').
          extends: true,
          plugins: [storybookTest({ configDir: path.join(import.meta.dirname, '.storybook') })],
          test: { name: 'storybook', browser: browser() },
        },
      ],
    },
  }),
);
