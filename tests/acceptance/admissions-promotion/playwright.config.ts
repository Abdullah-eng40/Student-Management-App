import { resolve } from "node:path";
import { defineConfig } from "@playwright/test";
import baseline from "../../../playwright.config";

const { webServer } = baseline;
if (!webServer || Array.isArray(webServer)) throw new Error("Expected one baseline Next.js test server.");

export default defineConfig({
  ...baseline,
  testDir: ".",
  testMatch: "*.browser.spec.ts",
  workers: 1,
  retries: 0,
  use: { ...baseline.use, trace: "off" },
  webServer: { ...webServer, cwd: resolve(__dirname, "../../..") },
});
