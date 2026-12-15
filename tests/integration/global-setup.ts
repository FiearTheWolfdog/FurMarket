import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { TestProject } from "vitest/node";
import { startEphemeralDatabase } from "../../scripts/db/ephemeral.ts";

export default async function setup(project: TestProject) {
  const directory = mkdtempSync(join(tmpdir(), "furmarket-itest-"));
  const database = await startEphemeralDatabase({ directory, database: "furmarket_test" });

  project.provide("databaseUrls", database.urls);
  return () => database.stop();
}
