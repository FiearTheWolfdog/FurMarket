import "server-only";
import { getDb } from "@/server/db/client";
import { getLogger } from "@/server/logging/logger";

export async function isDatabaseReady(): Promise<boolean> {
  try {
    await getDb().$queryRaw`SELECT 1`;
    return true;
  } catch (error) {
    // The response to the caller stays generic; the cause goes to the logs.
    getLogger().error({ err: error }, "Readiness check failed: the database is not reachable");
    return false;
  }
}
