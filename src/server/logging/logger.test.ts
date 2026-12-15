import { Writable } from "node:stream";
import { describe, expect, it } from "vitest";
import { createLogger } from "./logger";

function capture() {
  const lines: string[] = [];
  const stream = new Writable({
    write(chunk, _encoding, callback) {
      lines.push(String(chunk));
      callback();
    },
  });
  return { lines, stream };
}

describe("logger redaction", () => {
  it("never writes passwords, tokens, secrets, cookies, or authorization headers", () => {
    const { lines, stream } = capture();
    const logger = createLogger("info", stream);

    logger.info(
      {
        password: "hunter2",
        user: { password: "hunter3", token: "tok-abc" },
        headers: { authorization: "Bearer xyz", cookie: "session=abc" },
        secret: "s3cr3t",
      },
      "sign-in attempt",
    );

    const output = lines.join("");
    for (const leaked of ["hunter2", "hunter3", "tok-abc", "Bearer xyz", "session=abc", "s3cr3t"]) {
      expect(output).not.toContain(leaked);
    }
    expect(output).toContain("[redacted]");
    expect(output).toContain("sign-in attempt");
  });

  it("keeps non-sensitive fields", () => {
    const { lines, stream } = capture();
    createLogger("info", stream).info({ requestId: "req-1", action: "x" }, "ok");
    expect(lines.join("")).toContain("req-1");
  });
});
