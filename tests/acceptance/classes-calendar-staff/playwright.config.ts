import { defineConfig } from "@playwright/test";
import isolated from "../admissions-promotion/playwright.config";

export default defineConfig({ ...isolated, testDir: __dirname });
