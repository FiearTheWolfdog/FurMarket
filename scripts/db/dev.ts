import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { bootstrapDatabase, connectionUrl, randomSecret, roles, startCluster } from "./embedded.ts";

const root = process.cwd();
const dataDir = join(root, ".data");
const stateFile = join(dataDir, "dev-db.json");
const database = "furmarket";
const port = Number(process.env.DEV_DB_PORT ?? 54329);

interface DevState {
  superuserPassword: string;
  migratorPassword: string;
  appPassword: string;
  authSecret: string;
}

function loadState(): DevState {
  if (existsSync(stateFile)) {
    return JSON.parse(readFileSync(stateFile, "utf8")) as DevState;
  }
  const state: DevState = {
    superuserPassword: randomSecret(),
    migratorPassword: randomSecret(),
    appPassword: randomSecret(),
    authSecret: randomSecret(32),
  };
  mkdirSync(dataDir, { recursive: true });
  writeFileSync(stateFile, JSON.stringify(state, null, 2), { mode: 0o600 });
  return state;
}

// Adds any missing keys to .env.local without touching values the developer already set.
function ensureEnvLocal(values: Record<string, string>): string[] {
  const file = join(root, ".env.local");
  const existing = existsSync(file) ? readFileSync(file, "utf8") : "";
  const missing = Object.entries(values).filter(
    ([key]) => !new RegExp(`^${key}=`, "m").test(existing),
  );
  if (missing.length === 0) return [];
  const prefix = existing === "" || existing.endsWith("\n") ? existing : `${existing}\n`;
  writeFileSync(file, `${prefix}${missing.map(([key, value]) => `${key}=${value}`).join("\n")}\n`);
  return missing.map(([key]) => key);
}

function migrate(migrationUrl: string) {
  const prisma = createRequire(import.meta.url).resolve("prisma/build/index.js");
  return spawnSync(process.execPath, [prisma, "migrate", "deploy"], {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, MIGRATION_DATABASE_URL: migrationUrl },
  });
}

const state = loadState();
const cluster = await startCluster({
  databaseDir: join(dataDir, "postgres"),
  port,
  superuserPassword: state.superuserPassword,
  persistent: true,
});

await bootstrapDatabase(cluster, {
  database,
  migratorPassword: state.migratorPassword,
  appPassword: state.appPassword,
  allowShadowDatabase: true,
  withDataApiRoles: false,
});

const appUrl = connectionUrl(roles.app, state.appPassword, port, database);
const migratorUrl = connectionUrl(roles.migrator, state.migratorPassword, port, database);
const written = ensureEnvLocal({
  DATABASE_URL: appUrl,
  MIGRATION_DATABASE_URL: migratorUrl,
  AUTH_SECRET: state.authSecret,
});

const result = migrate(migratorUrl);
if (result.status !== 0) {
  console.error("Migrations failed; the database is still running.");
}

console.log(`\nLocal PostgreSQL is running on 127.0.0.1:${port} (database "${database}").`);
if (written.length > 0) console.log(`Wrote ${written.join(", ")} to .env.local.`);
console.log("Leave this running while you develop. Press Ctrl+C to stop it.\n");

let stopping = false;
async function shutdown() {
  if (stopping) return;
  stopping = true;
  console.log("\nStopping PostgreSQL...");
  await cluster.stop();
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

await new Promise(() => {});
