import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { Mailer } from "./mailer";

// Development and test mailer: writes each message to a JSON file instead of sending it.
export function createFileMailer(options: { directory: string; from: string }): Mailer {
  const directory = resolve(options.directory);

  return {
    async send(message) {
      await mkdir(directory, { recursive: true });
      const id = `${Date.now()}-${randomUUID()}`;
      const body = { id, from: options.from, createdAt: new Date().toISOString(), ...message };
      await writeFile(resolve(directory, `${id}.json`), JSON.stringify(body, null, 2), "utf8");
    },
  };
}
