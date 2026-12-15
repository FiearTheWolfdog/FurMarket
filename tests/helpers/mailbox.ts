import { readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";

export interface MailboxMessage {
  id: string;
  from: string;
  to: string;
  subject: string;
  text: string;
  html: string;
}

function mailboxDirectory(): string {
  const directory = process.env.MAILBOX_DIR;
  if (!directory) throw new Error("MAILBOX_DIR is not set");
  return directory;
}

export function readMailbox(): MailboxMessage[] {
  const directory = mailboxDirectory();
  let names: string[];
  try {
    names = readdirSync(directory).filter((name) => name.endsWith(".json"));
  } catch {
    return [];
  }
  return names.sort().map((name) => JSON.parse(readFileSync(join(directory, name), "utf8")));
}

export function clearMailbox() {
  rmSync(mailboxDirectory(), { recursive: true, force: true });
}

// Emails are sent in the background (never awaited by the request), so tests poll for them.
export async function waitForMail(
  predicate: (message: MailboxMessage) => boolean,
  timeoutMs = 5_000,
): Promise<MailboxMessage> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const found = readMailbox().find(predicate);
    if (found) return found;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error(
    `No matching email arrived. Mailbox holds: ${JSON.stringify(readMailbox().map((m) => [m.to, m.subject]))}`,
  );
}

export function linkIn(message: MailboxMessage): string {
  const link = /https?:\/\/[^\s"<]+/.exec(message.text)?.[0];
  if (!link) throw new Error(`No link in email "${message.subject}"`);
  return link;
}
