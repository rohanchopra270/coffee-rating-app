import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Unit tests only. The e2e/ specs are Playwright's and must not be
    // collected here — they import @playwright/test, which vitest can't run.
    include: ["src/**/*.test.ts"],
    exclude: ["e2e/**", "node_modules/**", ".next/**"],
  },
});
