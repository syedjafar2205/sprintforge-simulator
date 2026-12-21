import path from "node:path";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      { find: "@", replacement: path.resolve(__dirname, "./src") },
      { find: /^wobli$/, replacement: path.resolve(__dirname, "./node_modules/wobli/dist/index.js") },
      { find: /^wobli\/react$/, replacement: path.resolve(__dirname, "./node_modules/wobli/dist/Sticker.js") },
      { find: /^wobli\/icons\/(.*)$/, replacement: path.resolve(__dirname, "./node_modules/wobli/dist/icons/$1.js") },
    ],
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts", "tests/**/*.test.tsx"],
    testTimeout: 30_000,
    maxWorkers: 2,
  },
});
