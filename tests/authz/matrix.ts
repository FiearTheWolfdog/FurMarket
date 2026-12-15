import type { Access } from "@/server/http/registry";

// The authorization matrix. Every Server Action and protected route must be listed here with the
// access level it enforces. tests/authz/registry.test.ts fails when an operation is added without
// a matching entry, so no endpoint can ship without an explicit access decision.
export const operationMatrix: Record<string, { access: Access; who: string }> = {
  "accounts.register": {
    access: "public",
    who: "Anyone. Rate limited per IP and per email; never confirms whether an email is registered.",
  },
  "accounts.sign-in": {
    access: "public",
    who: "Anyone. Rate limited per IP and per account and IP; unverified accounts cannot sign in.",
  },
  "accounts.sign-out": {
    access: "user",
    who: "A signed-in user, for their own session only.",
  },
};
