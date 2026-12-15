import pg from "pg";
import { inject } from "vitest";

export type DatabaseRole = "superuser" | "migrator" | "app";

export async function withClient<T>(
  role: DatabaseRole,
  run: (client: pg.Client) => Promise<T>,
): Promise<T> {
  const client = new pg.Client({ connectionString: inject("databaseUrls")[role] });
  await client.connect();
  try {
    return await run(client);
  } finally {
    await client.end();
  }
}

// Runs a statement that is expected to fail and returns the PostgreSQL error message.
export async function failureOf(
  role: DatabaseRole,
  sql: string,
  params: unknown[] = [],
): Promise<string> {
  return withClient(role, async (client) => {
    try {
      await client.query(sql, params);
    } catch (error) {
      return error instanceof Error ? error.message : String(error);
    }
    return "";
  });
}

// Empties every application table. TRUNCATE needs the table owner, so this uses the migrator.
// The list comes from the catalog, so tables added by later migrations are covered automatically.
export async function resetData() {
  await withClient("migrator", async (client) => {
    const { rows } = await client.query<{ name: string }>(
      `SELECT quote_ident(tablename) AS name FROM pg_tables
       WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`,
    );
    await client.query(`TRUNCATE ${rows.map((row) => row.name).join(", ")} CASCADE`);
  });
}
