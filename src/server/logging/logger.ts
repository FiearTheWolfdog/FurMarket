import "server-only";
import pino, { type DestinationStream, type Logger } from "pino";
import { getEnv } from "@/config/env";

export const redactedPaths = [
  "password",
  "*.password",
  "token",
  "*.token",
  "secret",
  "*.secret",
  "authorization",
  "*.authorization",
  "cookie",
  "*.cookie",
  "headers.authorization",
  "headers.cookie",
];

export function createLogger(level: string, destination?: DestinationStream): Logger {
  return pino({ level, redact: { paths: redactedPaths, censor: "[redacted]" } }, destination);
}

let instance: Logger | undefined;

export function getLogger(): Logger {
  instance ??= createLogger(getEnv().LOG_LEVEL);
  return instance;
}
