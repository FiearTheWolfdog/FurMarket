import { join } from "node:path";
import { defineConfig, devices } from "@playwright/test";

const port = 3100;
const baseURL = `http://localhost:${port}`;

// Everything the end-to-end run creates lives here (it is git-ignored). The server script
// recreates the database on every start; tests read the emails it "sends" from the mailbox.
const stackDirectory = join(import.meta.dirname, ".data", "e2e");
const mailboxDirectory = join(stackDirectory, "mailbox");
process.env.MAILBOX_DIR = mailboxDirectory;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "node scripts/e2e/serve.ts",
    url: `${baseURL}/api/health/live`,
    env: { E2E_PORT: String(port), E2E_DIR: stackDirectory, MAILBOX_DIR: mailboxDirectory },
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    stdout: "pipe",
    stderr: "pipe",
  },
});
