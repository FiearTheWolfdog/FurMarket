import "server-only";
import { z } from "zod";

const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z.url({ protocol: /^https?$/ }).transform((url) => url.replace(/\/+$/, "")),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(50).default(5),
  AUTH_SECRET: z.string().min(32, "must be at least 32 characters"),
  MAIL_TRANSPORT: z.enum(["file"]).default("file"),
  MAIL_FROM: z.string().min(3).max(200),
  MAILBOX_DIR: z.string().min(1).default(".data/mailbox"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  TRUSTED_PROXY_HEADER: z
    .string()
    .regex(/^[a-z0-9-]+$/, "must be a lower-case header name")
    .optional(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

type EnvSource = Record<string, string | undefined>;

const developmentDefaults = {
  APP_URL: "http://localhost:3000",
  MAIL_FROM: "FurMarket <no-reply@furmarket.invalid>",
};

const loopbackHosts = new Set(["localhost", "127.0.0.1", "[::1]"]);

function definedOnly(source: EnvSource): Record<string, string> {
  return Object.fromEntries(
    Object.entries(source).filter(
      (entry): entry is [string, string] => entry[1] !== undefined && entry[1] !== "",
    ),
  );
}

function fail(message: string): never {
  throw new Error(`Invalid environment configuration:\n${message}`);
}

export function parseServerEnv(source: EnvSource): ServerEnv {
  const isProduction = source.NODE_ENV === "production";
  const input = isProduction
    ? definedOnly(source)
    : { ...developmentDefaults, ...definedOnly(source) };

  const result = serverEnvSchema.safeParse(input);
  if (!result.success) {
    const hint =
      !source.DATABASE_URL || !source.AUTH_SECRET
        ? "\nFor local development, run `npm run db:start` once to create the local database and credentials."
        : "";
    fail(`${z.prettifyError(result.error)}${hint}`);
  }

  const env = result.data;
  const isLoopback = loopbackHosts.has(new URL(env.APP_URL).hostname);
  if (isProduction && !isLoopback) {
    const problems: string[] = [];
    if (!env.APP_URL.startsWith("https://")) {
      problems.push("APP_URL must use https in production.");
    }
    if (env.MAIL_TRANSPORT === "file") {
      problems.push(
        "MAIL_TRANSPORT=file cannot be used on a public production host (no SMTP transport yet).",
      );
    }
    if (!env.TRUSTED_PROXY_HEADER) {
      // Without it every visitor shares one rate-limit bucket, which locks real people out.
      problems.push(
        "TRUSTED_PROXY_HEADER must name the header your platform sets to the real client IP, for example x-real-ip.",
      );
    }
    if (problems.length > 0) fail(problems.join("\n"));
  }
  return env;
}

let cached: ServerEnv | undefined;

export function getEnv(): ServerEnv {
  cached ??= parseServerEnv(process.env);
  return cached;
}
