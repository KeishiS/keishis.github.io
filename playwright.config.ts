import { defineConfig } from "@playwright/test";

const baseURL = "http://localhost:4321";

export default defineConfig({
    testDir: "tests/browser",
    outputDir: "test-results/playwright",
    use: { baseURL, contextOptions: { reducedMotion: "reduce" }, trace: "retain-on-failure" },
    webServer: { command: "pnpm dev", url: baseURL, reuseExistingServer: true },
});
