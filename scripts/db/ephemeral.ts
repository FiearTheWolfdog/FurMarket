import { spawnSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { join } from "node:path";
import { bootstrapDatabase, connectionUrl, randomSecret, roles, startCluster } from "./embedded.ts";

export interface EphemeralDatabase {
  urls: { superuser: string; migrator: string; app: string };
  stop(): Promise<void>;
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      server.close(() => resolve(typeof address === "object" && address ? address.port : 0));
    });
  });
}

function removeDirectory(directory: string) {
  rmSync(directory, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}

// A throw-away PostgreSQL cluster with the real roles and the real migrations applied, on a free
// port with random passwords. Nothing survives `stop()`. Shared by the integration tests and the
// end-to-end server so both run against the same shape of database a deployment has.
export async function startEphemeralDatabase(options: {
  directory: string;
  database: string;
}): Promise<EphemeralDatabase> {
  removeDirectory(options.directory);
  mkdirSync(options.directory, { recursive: true });

  const port = await freePort();
  const superuserPassword = randomSecret();
  const migratorPassword = randomSecret();
  const appPassword = randomSecret();

  const cluster = await startCluster({
    databaseDir: join(options.directory, "pg"),
    port,
    superuserPassword,
    persistent: false,
    fast: true,
  });
  const stop = async () => {
    await cluster.stop();
    removeDirectory(options.directory);
  };

  try {
    await bootstrapDatabase(cluster, {
      database: options.database,
      migratorPassword,
      appPassword,
      allowShadowDatabase: false,
      withDataApiRoles: true,
    });

    const urls = {
      superuser: connectionUrl("postgres", superuserPassword, port, options.database),
      migrator: connectionUrl(roles.migrator, migratorPassword, port, options.database),
      app: connectionUrl(roles.app, appPassword, port, options.database),
    };

    // Apply the real migrations through the Prisma CLI, exactly as a deployment would.
    const prisma = createRequire(import.meta.url).resolve("prisma/build/index.js");
    const migrate = spawnSync(process.execPath, [prisma, "migrate", "deploy"], {
      encoding: "utf8",
      env: { ...process.env, MIGRATION_DATABASE_URL: urls.migrator },
    });
    if (migrate.status !== 0) {
      throw new Error(`prisma migrate deploy failed:\n${migrate.stdout}\n${migrate.stderr}`);
    }

    return { urls, stop };
  } catch (error) {
    await stop();
    throw error;
  }
}
