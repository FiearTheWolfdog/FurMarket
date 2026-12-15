import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { getEnv } from "@/config/env";
import { PrismaClient } from "@/generated/prisma/client";

const globalForDb = globalThis as typeof globalThis & { furmarketDb?: PrismaClient };

function createClient(): PrismaClient {
  const env = getEnv();
  // The pg driver has no connection timeout by default, so set the pool limits explicitly.
  const adapter = new PrismaPg({
    connectionString: env.DATABASE_URL,
    max: env.DATABASE_POOL_MAX,
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 30_000,
  });
  return new PrismaClient({ adapter });
}

// Created lazily so importing this module never needs configuration (for example during a build).
// Cached on globalThis so development hot reloads do not open a new pool every time.
export function getDb(): PrismaClient {
  globalForDb.furmarketDb ??= createClient();
  return globalForDb.furmarketDb;
}
