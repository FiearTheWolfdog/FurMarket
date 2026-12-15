import { isDatabaseReady } from "@/server/health/readiness";

export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "no-store" };

export async function GET() {
  // Failure details stay in infrastructure logs and are never put in the response.
  return (await isDatabaseReady())
    ? Response.json({ status: "ok" }, { headers })
    : Response.json({ status: "unavailable" }, { status: 503, headers });
}
