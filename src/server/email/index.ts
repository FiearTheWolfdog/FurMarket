import "server-only";
import { getEnv } from "@/config/env";
import { createFileMailer } from "./file-mailer";
import type { Mailer } from "./mailer";

let instance: Mailer | undefined;

export function getMailer(): Mailer {
  if (!instance) {
    const env = getEnv();
    instance = createFileMailer({ directory: env.MAILBOX_DIR, from: env.MAIL_FROM });
  }
  return instance;
}

export type { EmailMessage, Mailer } from "./mailer";
