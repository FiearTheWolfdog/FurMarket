import { describe, expect, it } from "vitest";
import { GET } from "@/app/api/health/ready/route";

describe("GET /api/health/ready", () => {
  it("reports ok against the real database, connected as the application role", async () => {
    const response = await GET();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
  });
});
