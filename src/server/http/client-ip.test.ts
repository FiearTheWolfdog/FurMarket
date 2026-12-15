import { describe, expect, it } from "vitest";
import { clientIp } from "./client-ip";

const headers = (entries: Record<string, string>) => new Headers(entries);

describe("clientIp", () => {
  it("ignores every header when no trusted header is configured", () => {
    const forged = headers({ "x-forwarded-for": "6.6.6.6", "x-real-ip": "6.6.6.6" });
    expect(clientIp(forged, undefined)).toBe("unknown");
  });

  it("reads only the configured header", () => {
    const request = headers({ "x-real-ip": "203.0.113.7", "x-forwarded-for": "6.6.6.6" });
    expect(clientIp(request, "x-real-ip")).toBe("203.0.113.7");
  });

  it("takes the first address of a list and strips ports", () => {
    expect(clientIp(headers({ "x-client": "198.51.100.4:5555, 10.0.0.1" }), "x-client")).toBe(
      "198.51.100.4",
    );
    expect(clientIp(headers({ "x-client": "[2001:db8::1]:443" }), "x-client")).toBe("2001:db8::1");
    expect(clientIp(headers({ "x-client": "2001:db8::2" }), "x-client")).toBe("2001:db8::2");
  });

  it("falls back to unknown for missing or malformed values", () => {
    expect(clientIp(headers({}), "x-real-ip")).toBe("unknown");
    expect(clientIp(headers({ "x-real-ip": "not-an-ip" }), "x-real-ip")).toBe("unknown");
    expect(clientIp(headers({ "x-real-ip": "999.1.1.1" }), "x-real-ip")).toBe("unknown");
  });
});
