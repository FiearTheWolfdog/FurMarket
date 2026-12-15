import { escapeHtml } from "@/lib/html";
import type { EmailMessage } from "./mailer";

function layout(bodyHtml: string): string {
  return `<!doctype html><html lang="en"><body style="font-family:system-ui,sans-serif;line-height:1.5;color:#1f1f1f">${bodyHtml}<p style="color:#616161;font-size:13px">FurMarket</p></body></html>`;
}

// This goes to an address nobody has proven they own yet, so it never repeats anything the person
// who requested it typed (such as a display name): that would let anyone put their own words in a
// FurMarket-branded message to a stranger.
export function verificationEmail(input: { to: string; url: string }): EmailMessage {
  return {
    to: input.to,
    subject: "Confirm your email for FurMarket",
    text: [
      "Hi,",
      "",
      "Confirm your email address to finish creating your FurMarket account:",
      input.url,
      "",
      "This link expires in 24 hours. If you did not create an account, you can ignore this message.",
    ].join("\n"),
    html: layout(
      `<p>Hi,</p>` +
        `<p>Confirm your email address to finish creating your FurMarket account:</p>` +
        `<p><a href="${escapeHtml(input.url)}">Confirm my email</a></p>` +
        `<p>This link expires in 24 hours. If you did not create an account, you can ignore this message.</p>`,
    ),
  };
}

export function existingAccountEmail(input: {
  to: string;
  name: string;
  signInUrl: string;
}): EmailMessage {
  return {
    to: input.to,
    subject: "Someone tried to create a FurMarket account with your email",
    text: [
      `Hi ${input.name},`,
      "",
      "Someone tried to create a FurMarket account using this email address, but an account already exists.",
      `If that was you, sign in instead: ${input.signInUrl}`,
      "If it was not you, you can ignore this message. Your account is unchanged.",
    ].join("\n"),
    html: layout(
      `<p>Hi ${escapeHtml(input.name)},</p>` +
        `<p>Someone tried to create a FurMarket account using this email address, but an account already exists.</p>` +
        `<p>If that was you, <a href="${escapeHtml(input.signInUrl)}">sign in instead</a>. ` +
        `If it was not you, you can ignore this message. Your account is unchanged.</p>`,
    ),
  };
}
