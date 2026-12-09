import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
    environment: 'node',
    testTimeout: 60000,
    coverage: {
      provider: 'v8',
      include: ['src/sim/**', 'src/persist/**', 'src/ui/**'],
    },
  },
});
