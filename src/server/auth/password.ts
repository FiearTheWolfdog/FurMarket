import "server-only";
import { hash, verify } from "@node-rs/argon2";

// Argon2id with OWASP's first recommended minimum: 19 MiB of memory, 2 passes, 1 lane.
const options = { memoryCost: 19_456, timeCost: 2, parallelism: 1 };

export async function hashPassword(password: string): Promise<string> {
  return hash(password.normalize("NFKC"), options);
}

export async function verifyPassword(input: { hash: string; password: string }): Promise<boolean> {
  try {
    return await verify(input.hash, input.password.normalize("NFKC"));
  } catch {
    // A malformed stored hash must read as "wrong password", never as a server error.
    return false;
  }
}
