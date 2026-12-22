import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [tailwindcss()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./ui/src", import.meta.url)) },
  },
  test: {
    // The slowest tests render real pages: on a busy machine they take longer than Vitest's 5 seconds.
    testTimeout: 30_000,
    hookTimeout: 30_000,
    execArgv: ["--no-experimental-webstorage"],
    css: { include: [/\.css\?inline$/] },
    include: ["core/**/*.test.{ts,tsx}", "api/**/*.test.{ts,tsx}", "ui/**/*.test.{ts,tsx}", "cli/**/*.test.{ts,tsx}"],
  },
});
