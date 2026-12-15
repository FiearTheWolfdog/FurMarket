import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { inject } from "vitest";

// Runs before each integration test file, so the app's own configuration code works unchanged.
const urls = inject("databaseUrls");

process.env.DATABASE_URL = urls.app;
process.env.DATABASE_POOL_MAX = "5";
process.env.AUTH_SECRET = "integration-test-secret-integration-test-secret";
process.env.APP_URL = "http://localhost:3100";
process.env.MAIL_FROM = "FurMarket <no-reply@furmarket.invalid>";
process.env.MAILBOX_DIR = mkdtempSync(join(tmpdir(), "furmarket-mail-"));
process.env.LOG_LEVEL = "silent";
