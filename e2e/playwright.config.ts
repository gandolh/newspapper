import { fileURLToPath } from "node:url";
import { defineConfig } from "@playwright/test";

const port = Number(process.env["E2E_PORT"] ?? 4781);
const executablePath = process.env["E2E_CHROMIUM"] || undefined;

export default defineConfig({
  testDir: fileURLToPath(new URL(".", import.meta.url)),
  testMatch: "**/*.spec.ts",
  workers: 2,
  fullyParallel: false,
  reporter: "list",
  timeout: 60_000,
  outputDir: fileURLToPath(new URL("../node_modules/.tmp/e2e-results", import.meta.url)),
  use: {
    baseURL: `http://localhost:${port}`,
    headless: true,
    launchOptions: { executablePath },
  },
  webServer: {
    command: `node ../node_modules/vite/bin/vite.js --port ${port} --strictPort`,
    cwd: fileURLToPath(new URL("../ui", import.meta.url)),
    port,
    reuseExistingServer: true,
    timeout: 90_000,
  },
});
