import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { randomSecret } from "../db/embedded.ts";
import { startEphemeralDatabase } from "../db/ephemeral.ts";

// Starts everything the browser tests need and keeps it running until Playwright stops it:
// a throw-away PostgreSQL with the real migrations, then the production build of the app
// pointed at it. Playwright starts web servers before its own global setup, which is why the
// database is started here rather than there.
const port = process.env.E2E_PORT;
const directory = process.env.E2E_DIR;
const mailboxDirectory = process.env.MAILBOX_DIR;
if (!port || !directory || !mailboxDirectory) {
  throw new Error("E2E_PORT, E2E_DIR, and MAILBOX_DIR must be set (see playwright.config.ts).");
}

const database = await startEphemeralDatabase({
  directory: join(resolve(directory), "db"),
  database: "furmarket_e2e",
});

// Every setting is passed explicitly so a developer's .env.local can never leak into the run.
const env = {
  ...process.env,
  APP_URL: `http://localhost:${port}`,
  DATABASE_URL: database.urls.app,
  DATABASE_POOL_MAX: "5",
  AUTH_SECRET: randomSecret(48),
  MAIL_TRANSPORT: "file",
  MAIL_FROM: "FurMarket <no-reply@furmarket.invalid>",
  MAILBOX_DIR: resolve(mailboxDirectory),
  LOG_LEVEL: "warn",
  // Each test presents its own address in this header, so tests do not share rate-limit buckets.
  TRUSTED_PROXY_HEADER: "x-forwarded-for",
};

const next = createRequire(import.meta.url).resolve("next/dist/bin/next");
const server = spawn(process.execPath, [next, "start", "--port", port], {
  env,
  stdio: "inherit",
});

let stopping = false;
async function shutdown(exitCode: number) {
  if (stopping) return;
  stopping = true;
  server.kill();
  await database.stop().catch((error: unknown) => {
    console.error("Could not stop the end-to-end database cleanly:", error);
  });
  process.exit(exitCode);
}

server.once("exit", (code) => void shutdown(code ?? 1));
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => void shutdown(0));
}
