import "server-only";
import { after } from "next/server";
import { getLogger } from "@/server/logging/logger";

// Runs `work` without making the request wait for it, and keeps it alive past the response on
// serverless hosts (where code that outlives the response can be frozen mid-way) by handing it to
// Next's `after`. Outside a request, in scripts and tests, `after` is unavailable and the promise
// simply runs on its own. A failure is logged and never thrown: nobody is waiting to receive it.
export function runAfterResponse(work: () => Promise<void>, what: string): void {
  const task = work().catch((error: unknown) => {
    getLogger().error({ err: error }, `Background work failed: ${what}`);
  });
  try {
    after(task);
  } catch {
    // No request scope.
  }
}
