import swc from "unplugin-swc";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: true,
    root: "./",
    include: ["src/**/*.spec.ts", "test/**/*.e2e-spec.ts"],
    testTimeout: 180_000,
    hookTimeout: 180_000,
  },
  plugins: [swc.vite()],
});
