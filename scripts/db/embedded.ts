import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { join } from "node:path";
import EmbeddedPostgres from "embedded-postgres";
import pg from "pg";

export const roles = {
  migrator: "furmarket_migrator",
  app: "furmarket_app",
} as const;

const identifier = /^[a-z_][a-z0-9_]*$/;
const dataApiRoles = ["anon", "authenticated", "service_role"] as const;

export function randomSecret(bytes = 24): string {
  return randomBytes(bytes).toString("base64url");
}

export interface Cluster {
  port: number;
  connect(database?: string): Promise<pg.Client>;
  stop(): Promise<void>;
}

export interface ClusterOptions {
  databaseDir: string;
  port: number;
  superuserPassword: string;
  persistent: boolean;
  /** Trade durability for speed. Only for throw-away clusters. */
  fast?: boolean;
}

export async function startCluster(options: ClusterOptions): Promise<Cluster> {
  const flags = ["-c", "listen_addresses=127.0.0.1"];
  if (options.fast) {
    flags.push("-c", "fsync=off", "-c", "synchronous_commit=off", "-c", "full_page_writes=off");
  }

  const recentErrors: string[] = [];
  const instance = new EmbeddedPostgres({
    databaseDir: options.databaseDir,
    port: options.port,
    user: "postgres",
    password: options.superuserPassword,
    authMethod: "scram-sha-256",
    persistent: options.persistent,
    postgresFlags: flags,
    onLog: () => {},
    onError: (message) => {
      recentErrors.push(String(message));
      if (recentErrors.length > 20) recentErrors.shift();
    },
  });

  try {
    if (!existsSync(join(options.databaseDir, "PG_VERSION"))) {
      await instance.initialise();
    }
    await instance.start();
  } catch (error) {
    const detail = recentErrors.join("").trim();
    throw new Error(
      `Could not start the embedded PostgreSQL cluster (it cannot run from an elevated shell).${detail ? `\n${detail}` : ""}`,
      { cause: error },
    );
  }

  return {
    port: options.port,
    async connect(database = "postgres") {
      const client = instance.getPgClient(database, "127.0.0.1");
      await client.connect();
      return client;
    },
    stop: () => instance.stop(),
  };
}

export interface BootstrapOptions {
  database: string;
  migratorPassword: string;
  appPassword: string;
  /** Lets `prisma migrate dev` create its shadow database. Development only. */
  allowShadowDatabase: boolean;
  /** Create the NOLOGIN roles that Supabase's Data API uses, so tests exercise the revokes. */
  withDataApiRoles: boolean;
}

export async function bootstrapDatabase(cluster: Cluster, options: BootstrapOptions) {
  if (!identifier.test(options.database)) {
    throw new Error(`Unsafe database name: ${options.database}`);
  }

  const admin = await cluster.connect("postgres");
  try {
    const exists = async (sql: string, value: string) =>
      ((await admin.query(sql, [value])).rowCount ?? 0) > 0;
    const literal = (value: string) => admin.escapeLiteral(value);

    if (!(await exists("SELECT 1 FROM pg_roles WHERE rolname = $1", roles.migrator))) {
      await admin.query(
        `CREATE ROLE ${roles.migrator} LOGIN PASSWORD ${literal(options.migratorPassword)} NOSUPERUSER NOCREATEROLE ${options.allowShadowDatabase ? "CREATEDB" : "NOCREATEDB"}`,
      );
    }
    if (!(await exists("SELECT 1 FROM pg_roles WHERE rolname = $1", roles.app))) {
      // BYPASSRLS because every table has deny-all row-level security (it shields the
      // Supabase Data API); authorization itself happens in the application.
      await admin.query(
        `CREATE ROLE ${roles.app} LOGIN PASSWORD ${literal(options.appPassword)} NOSUPERUSER NOCREATEDB NOCREATEROLE BYPASSRLS`,
      );
    }
    if (options.withDataApiRoles) {
      for (const role of dataApiRoles) {
        if (!(await exists("SELECT 1 FROM pg_roles WHERE rolname = $1", role))) {
          await admin.query(`CREATE ROLE ${role} NOLOGIN`);
        }
      }
    }
    if (!(await exists("SELECT 1 FROM pg_database WHERE datname = $1", options.database))) {
      await admin.query(`CREATE DATABASE ${options.database} OWNER ${roles.migrator}`);
    }
  } finally {
    await admin.end();
  }

  const database = await cluster.connect(options.database);
  try {
    await database.query(`REVOKE ALL ON DATABASE ${options.database} FROM PUBLIC`);
    await database.query(
      `GRANT CONNECT ON DATABASE ${options.database} TO ${roles.app}, ${roles.migrator}`,
    );
    await database.query("REVOKE CREATE ON SCHEMA public FROM PUBLIC");
    await database.query(`GRANT USAGE ON SCHEMA public TO ${roles.app}`);
    // Tables the migrator creates are readable and writable by the app role. Append-only
    // tables revoke UPDATE and DELETE in their own migrations.
    await database.query(
      `ALTER DEFAULT PRIVILEGES FOR ROLE ${roles.migrator} IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ${roles.app}`,
    );
  } finally {
    await database.end();
  }
}

export function connectionUrl(
  role: string,
  password: string,
  port: number,
  database: string,
): string {
  return `postgresql://${role}:${password}@127.0.0.1:${port}/${database}`;
}
