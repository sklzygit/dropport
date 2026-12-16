import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:5291",
    channel: process.platform === "win32" ? "msedge" : undefined,
  },
  webServer: {
    command: "npm run demo -- --host 127.0.0.1 --port 5291 --strictPort",
    url: "http://127.0.0.1:5291",
  },
});
