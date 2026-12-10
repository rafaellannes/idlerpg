import { defineConfig } from 'vitest/config';

/** Testes da auditoria (fora do npm test do projeto): CI=true npx vitest run --config scripts/auditoria/vitest.config.ts */
export default defineConfig({
  test: { include: ['scripts/auditoria/**/*.test.ts'], environment: 'node', testTimeout: 120000 },
});
