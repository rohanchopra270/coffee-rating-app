import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // Mirrors the "@/*" -> "./src/*" mapping in tsconfig.json. Vitest doesn't
  // read tsconfig paths on its own, and until now no unit-tested module
  // happened to use the alias — the first one that did failed to resolve at
  // import time rather than failing a assertion, so the suite went red for a
  // reason that had nothing to do with the code under test.
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    // Unit tests only. The e2e/ specs are Playwright's and must not be
    // collected here — they import @playwright/test, which vitest can't run.
    include: ["src/**/*.test.ts"],
    exclude: ["e2e/**", "node_modules/**", ".next/**"],
  },
});
