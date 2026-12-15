import { defineConfig } from "vite-plus";

// the tests run the pure modules in node, without the worker runtime of vite.config.ts
export default defineConfig({
  test: { include: ["test/**/*.test.ts"] },
});
