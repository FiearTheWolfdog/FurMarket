import { config } from "dotenv";
import { defineConfig } from "prisma/config";

config({ path: [".env.local", ".env"], quiet: true });

export default defineConfig({
  schema: "prisma/schema",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // Empty is fine for `prisma generate`, which never connects. Migrations need the migrator URL.
    url: process.env.MIGRATION_DATABASE_URL ?? "",
  },
});
