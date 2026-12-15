import { beforeEach, describe, expect, it } from "vitest";
import { failureOf, resetData, withClient } from "../helpers/db";

const dataApiRoles = ["anon", "authenticated", "service_role"];
const tablePrivileges = [
  "SELECT",
  "INSERT",
  "UPDATE",
  "DELETE",
  "TRUNCATE",
  "REFERENCES",
  "TRIGGER",
];

async function applicationTables(): Promise<string[]> {
  return withClient("app", async (client) => {
    const result = await client.query<{ relname: string }>(
      `SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p') ORDER BY c.relname`,
    );
    return result.rows.map((row) => row.relname);
  });
}

const insertUser = `INSERT INTO users (id, name, email, age_group, age_affirmed_at, updated_at)
  VALUES (gen_random_uuid(), $1, $2, 'ADULT', now(), now()) RETURNING id`;

// Everything in the public schema that is not a plain table but that the Data API can still
// reach: views, materialized views, foreign tables, sequences, and functions (Supabase exposes
// functions as RPC endpoints, and PostgreSQL grants EXECUTE on new ones to PUBLIC by default).
async function exposedToDataApi(client: import("pg").Client): Promise<string[]> {
  const found: string[] = [];
  for (const role of dataApiRoles) {
    const relations = await client.query<{ name: string; allowed: boolean }>(
      `SELECT c.relname AS name,
              CASE WHEN c.relkind = 'S'
                THEN has_sequence_privilege($1, c.oid, 'USAGE')
                  OR has_sequence_privilege($1, c.oid, 'SELECT')
                  OR has_sequence_privilege($1, c.oid, 'UPDATE')
                ELSE has_table_privilege($1, c.oid, 'SELECT')
                  OR has_table_privilege($1, c.oid, 'INSERT')
                  OR has_table_privilege($1, c.oid, 'UPDATE')
                  OR has_table_privilege($1, c.oid, 'DELETE')
              END AS allowed
       FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'public' AND c.relkind IN ('v', 'm', 'f', 'S')`,
      [role],
    );
    for (const row of relations.rows) if (row.allowed) found.push(`${role} -> ${row.name}`);

    const functions = await client.query<{ name: string; allowed: boolean }>(
      `SELECT p.proname AS name, has_function_privilege($1, p.oid, 'EXECUTE') AS allowed
       FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
       WHERE n.nspname = 'public'`,
      [role],
    );
    for (const row of functions.rows) if (row.allowed) found.push(`${role} -> ${row.name}()`);
  }
  return found;
}

beforeEach(async () => {
  await resetData();
});

describe("Data API shield (deny-all row-level security)", () => {
  it("enables row-level security on every table, including Prisma's own", async () => {
    const unprotected = await withClient("app", async (client) => {
      const result = await client.query<{ relname: string }>(
        `SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
         WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p') AND NOT c.relrowsecurity`,
      );
      return result.rows.map((row) => row.relname);
    });

    const tables = await applicationTables();
    expect(tables).toContain("_prisma_migrations");
    expect(tables).toContain("users");
    expect(unprotected).toEqual([]);
  });

  it("leaves the Supabase Data API roles without a single table privilege", async () => {
    const tables = await applicationTables();
    const granted = await withClient("app", async (client) => {
      const found: string[] = [];
      for (const role of dataApiRoles) {
        for (const table of tables) {
          for (const privilege of tablePrivileges) {
            const result = await client.query<{ allowed: boolean }>(
              "SELECT has_table_privilege($1, $2, $3) AS allowed",
              [role, `public.${table}`, privilege],
            );
            if (result.rows[0]?.allowed) found.push(`${role} ${privilege} ${table}`);
          }
        }
      }
      return found;
    });

    expect(granted).toEqual([]);
  });

  it("makes an anonymous Data API request fail outright", async () => {
    const outcome = await withClient("superuser", async (client) => {
      await client.query("SET ROLE anon");
      try {
        await client.query("SELECT 1 FROM users");
        return "";
      } catch (error) {
        return error instanceof Error ? error.message : String(error);
      } finally {
        await client.query("RESET ROLE");
      }
    });

    expect(outcome).toMatch(/permission denied/i);
  });

  it("keeps the securing function away from the Data API roles", async () => {
    const callable = await withClient("app", async (client) => {
      const result = await client.query<{ role: string; allowed: boolean }>(
        `SELECT r AS role, has_function_privilege(r, 'furmarket_secure_public_tables()', 'EXECUTE') AS allowed
         FROM unnest($1::text[]) AS r`,
        [dataApiRoles],
      );
      return result.rows.filter((row) => row.allowed).map((row) => row.role);
    });

    expect(callable).toEqual([]);
  });

  it("exposes no views, sequences, or functions to the Data API roles", async () => {
    expect(await withClient("app", exposedToDataApi)).toEqual([]);
  });

  it("would notice a view or function that a future migration leaves open", async () => {
    await withClient("migrator", async (client) => {
      await client.query("CREATE VIEW zz_probe_view AS SELECT 1 AS x");
      await client.query("GRANT SELECT ON zz_probe_view TO anon");
      await client.query(
        "CREATE FUNCTION zz_probe_fn() RETURNS integer LANGUAGE sql AS 'SELECT 1'",
      );
    });

    const exposed = await withClient("app", exposedToDataApi);
    await withClient("migrator", async (client) => {
      await client.query("DROP VIEW zz_probe_view");
      await client.query("DROP FUNCTION zz_probe_fn()");
    });

    expect(exposed).toContain("anon -> zz_probe_view");
    expect(exposed).toContain("anon -> zz_probe_fn()");
    expect(exposed).toContain("authenticated -> zz_probe_fn()");
  });

  it("secures a table that a future migration creates, when the function is called", async () => {
    await withClient("migrator", async (client) => {
      await client.query("CREATE TABLE zz_future_probe (id integer)");
      await client.query("GRANT SELECT ON zz_future_probe TO anon");
    });

    const before = await withClient("app", async (client) => {
      const result = await client.query<{ rls: boolean; anon: boolean }>(
        `SELECT relrowsecurity AS rls, has_table_privilege('anon', 'zz_future_probe', 'SELECT') AS anon
         FROM pg_class WHERE relname = 'zz_future_probe'`,
      );
      return result.rows[0];
    });
    expect(before).toEqual({ rls: false, anon: true });

    await withClient("migrator", (client) =>
      client.query("SELECT furmarket_secure_public_tables()"),
    );

    const after = await withClient("app", async (client) => {
      const result = await client.query<{ rls: boolean; anon: boolean }>(
        `SELECT relrowsecurity AS rls, has_table_privilege('anon', 'zz_future_probe', 'SELECT') AS anon
         FROM pg_class WHERE relname = 'zz_future_probe'`,
      );
      return result.rows[0];
    });
    await withClient("migrator", (client) => client.query("DROP TABLE zz_future_probe"));

    expect(after).toEqual({ rls: true, anon: false });
  });
});

describe("least-privilege application role", () => {
  it("reads and writes ordinary tables despite deny-all row-level security", async () => {
    await withClient("app", async (client) => {
      const created = await client.query<{ id: string }>(insertUser, ["Ada", "ada@example.com"]);
      const id = created.rows[0]?.id;
      expect((await client.query("SELECT 1 FROM users WHERE id = $1", [id])).rowCount).toBe(1);
      await client.query("UPDATE users SET name = 'Ada L' WHERE id = $1", [id]);
      await client.query("DELETE FROM users WHERE id = $1", [id]);
      expect((await client.query("SELECT 1 FROM users")).rowCount).toBe(0);
    });
  });

  it("cannot change the schema", async () => {
    expect(await failureOf("app", "CREATE TABLE intruder (id integer)")).toMatch(
      /permission denied/i,
    );
    expect(await failureOf("app", 'DROP TABLE "users"')).toMatch(
      /must be owner|permission denied/i,
    );
    expect(await failureOf("app", 'ALTER TABLE "users" ADD COLUMN x integer')).toMatch(
      /must be owner|permission denied/i,
    );
  });

  it("cannot truncate tables", async () => {
    expect(await failureOf("app", 'TRUNCATE "users" CASCADE')).toMatch(/permission denied/i);
  });
});

describe("append-only audit log", () => {
  it("lets the application insert and read entries but never change or remove them", async () => {
    await withClient("app", async (client) => {
      await client.query(
        `INSERT INTO audit_logs (id, action, target_type, target_id) VALUES (gen_random_uuid(), 'test.event', 'user', 'abc')`,
      );
      expect((await client.query("SELECT 1 FROM audit_logs")).rowCount).toBe(1);
    });

    expect(await failureOf("app", "UPDATE audit_logs SET action = 'tampered'")).toMatch(
      /permission denied/i,
    );
    expect(await failureOf("app", "DELETE FROM audit_logs")).toMatch(/permission denied/i);
    expect(await failureOf("app", "TRUNCATE audit_logs")).toMatch(/permission denied/i);
  });
});

describe("database constraints", () => {
  it("rejects unknown staff roles and non-normalized emails", async () => {
    const unknownRole = `INSERT INTO users (id, name, email, role, age_group, age_affirmed_at, updated_at)
      VALUES (gen_random_uuid(), 'X', 'x@example.com', 'superuser', 'ADULT', now(), now())`;
    expect(await failureOf("app", unknownRole)).toContain("users_role_chk");
    expect(await failureOf("app", insertUser, ["X", "Mixed@Example.com"])).toContain(
      "users_email_lower_chk",
    );
  });

  it("enforces username format, case-folded uniqueness, and field limits on profiles", async () => {
    const user = await withClient("app", async (client) => {
      const result = await client.query<{ id: string }>(insertUser, ["Fox", "fox@example.com"]);
      return result.rows[0]?.id;
    });
    const insertProfile = (
      username: string,
      lower: string,
      bio = "",
      website: string | null = null,
    ) =>
      failureOf(
        "app",
        `INSERT INTO profiles (user_id, username, username_lower, display_name, bio, website_url, updated_at)
         VALUES ($1, $2, $3, 'Fox', $4, $5, now())`,
        [user, username, lower, bio, website],
      );

    expect(await insertProfile("a b", "a b")).toContain("profiles_username_format_chk");
    expect(await insertProfile("ab", "ab")).toContain("profiles_username_format_chk");
    expect(await insertProfile("FoxyLady", "foxylady2")).toContain("profiles_username_lower_chk");
    expect(await insertProfile("FoxyLady", "foxylady", "x".repeat(1001))).toContain(
      "profiles_bio_len_chk",
    );
    expect(await insertProfile("FoxyLady", "foxylady", "", "http://insecure.example")).toContain(
      "profiles_website_https_chk",
    );
    expect(await insertProfile("FoxyLady", "foxylady")).toBe("");

    const other = await withClient("app", async (client) => {
      const result = await client.query<{ id: string }>(insertUser, ["Wolf", "wolf@example.com"]);
      return result.rows[0]?.id;
    });
    const clash = await failureOf(
      "app",
      `INSERT INTO profiles (user_id, username, username_lower, display_name, updated_at)
       VALUES ($1, 'FOXYLADY', 'foxylady', 'Wolf', now())`,
      [other],
    );
    expect(clash).toContain("profiles_username_lower_key");
  });

  it("keeps the rate-limit table unlogged", async () => {
    const persistence = await withClient("app", async (client) => {
      const result = await client.query<{ relpersistence: string }>(
        "SELECT relpersistence FROM pg_class WHERE relname = 'rate_limit_buckets'",
      );
      return result.rows[0]?.relpersistence;
    });
    expect(persistence).toBe("u");
  });
});
