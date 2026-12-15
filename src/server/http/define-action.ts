import "server-only";
import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { getEnv } from "@/config/env";
import { getActorFromHeaders } from "@/server/auth/session";
import { getLogger } from "@/server/logging/logger";
import { consumeRateLimit } from "@/server/rate-limit/limiter";
import { clientIp } from "./client-ip";
import { createActionFactory } from "./runner";

export const defineAction = createActionFactory({
  async getContext() {
    const requestHeaders = await headers();
    return {
      actor: await getActorFromHeaders(requestHeaders),
      headers: requestHeaders,
      ip: clientIp(requestHeaders, getEnv().TRUSTED_PROXY_HEADER),
      requestId: randomUUID(),
    };
  },
  consumeRateLimit,
  logError: ({ requestId, action, error }) => {
    getLogger().error({ err: error, requestId, action }, "Unhandled error in action");
  },
  rethrow: unstable_rethrow,
});

export type { ActionResult } from "./runner";
