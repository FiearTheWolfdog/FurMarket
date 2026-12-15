import "server-only";
import { APIError } from "better-auth/api";
import { getAuth } from "@/server/auth/auth";
import { errors } from "@/server/http/errors";
import { withMinimumDuration } from "@/server/http/min-duration";
import { getLogger } from "@/server/logging/logger";
import { createInitialProfile, isUsernameTaken } from "@/modules/profiles";
import { deleteStaleUnverifiedUsers, deleteUser, userExists } from "./repository";
import type { RegisterInput, SignInInput } from "./schemas";

// Versions of the drafts people accept at sign-up. The real documents arrive with Phase 6.
export const POLICY_VERSIONS = [
  { policyKey: "TERMS", version: "draft-1" },
  { policyKey: "PRIVACY", version: "draft-1" },
] as const;

// A confirmation link lasts a day, and signing in asks for a fresh one, so a week is generous.
// After that an unconfirmed account is removed, which frees its username and address (otherwise
// anyone could hold usernames, or a stranger's address, indefinitely by registering them).
export const UNVERIFIED_ACCOUNT_DAYS = 7;
const PRUNE_PROBABILITY = 0.01;
const PRUNE_BATCH = 50;

export function pruneStaleUnverifiedAccounts(): Promise<number> {
  return deleteStaleUnverifiedUsers(UNVERIFIED_ACCOUNT_DAYS, PRUNE_BATCH);
}

interface RequestInfo {
  headers: Headers;
}

// Where the link in a confirmation email sends people afterwards. Better Auth adds an `error`
// parameter when the link is invalid or expired, so the page can tell the three cases apart.
export const EMAIL_CONFIRMED_PATH = "/verify-email?confirmed=1";

function authErrorCode(error: unknown): string | undefined {
  if (!(error instanceof APIError)) return undefined;
  const body = error.body as { code?: unknown } | undefined;
  return typeof body?.code === "string" ? body.code : undefined;
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

const usernameTaken = () =>
  errors.domain("Please fix the highlighted fields.", { username: ["That username is taken."] });

// A new address takes a few milliseconds longer than one that already has an account (measured:
// about 23 ms against 18 ms, with a spread of 2 to 5 ms), because only the new one creates a
// profile. Every registration therefore takes at least this long, which hides the difference for
// as long as the real work stays under it. Re-measure on production hardware (Phase 7).
export const REGISTRATION_MIN_DURATION_MS = 250;

export function registerAccountPaced(request: RequestInfo, input: RegisterInput): Promise<void> {
  return withMinimumDuration(REGISTRATION_MIN_DURATION_MS, () => registerAccount(request, input));
}

// Registration never reveals whether an email already has an account: the response is identical,
// and the existing owner gets an email instead (see `onExistingUserSignUp` in the auth config).
export async function registerAccount(request: RequestInfo, input: RegisterInput): Promise<void> {
  // With no scheduled job yet, about one registration in a hundred clears a batch of expired
  // unconfirmed accounts. It runs before anything that depends on the email address, so it cannot
  // make "new address" and "existing address" differ in how long they take.
  if (Math.random() < PRUNE_PROBABILITY) {
    await pruneStaleUnverifiedAccounts().catch((error: unknown) => {
      getLogger().warn({ err: error }, "Could not remove expired unconfirmed accounts");
    });
  }

  if (await isUsernameTaken(input.username)) throw usernameTaken();

  let userId: string;
  try {
    const result = await getAuth().api.signUpEmail({
      body: {
        name: input.displayName,
        email: input.email,
        password: input.password,
        ageGroup: input.ageGroup,
        callbackURL: EMAIL_CONFIRMED_PATH,
      },
      headers: request.headers,
    });
    userId = result.user.id;
  } catch (error) {
    if (authErrorCode(error) === "USER_ALREADY_EXISTS") return;
    getLogger().warn({ err: error, code: authErrorCode(error) }, "Sign-up rejected by auth");
    throw errors.domain("We could not create that account. Check your details and try again.");
  }

  // For an existing email, Better Auth returns a made-up user. Only a real one gets a profile.
  if (!(await userExists(userId))) return;

  try {
    await createInitialProfile({
      userId,
      username: input.username,
      displayName: input.displayName,
      ageGroup: input.ageGroup,
      policyVersions: [...POLICY_VERSIONS],
    });
  } catch (error) {
    // Never leave an account without a profile: remove it, so the person can simply retry.
    await deleteUser(userId).catch((cleanupError: unknown) => {
      getLogger().error({ err: cleanupError, userId }, "Could not remove half-registered account");
    });
    if (isUniqueViolation(error)) throw usernameTaken();
    throw error;
  }
}

export async function signInAccount(request: RequestInfo, input: SignInInput): Promise<void> {
  try {
    await getAuth().api.signInEmail({
      body: { email: input.email, password: input.password, callbackURL: EMAIL_CONFIRMED_PATH },
      headers: request.headers,
    });
  } catch (error) {
    const code = authErrorCode(error);
    if (code === "EMAIL_NOT_VERIFIED") {
      // A new link is sent when the address is under its hourly limit, so do not promise one.
      throw errors.domain(
        "Confirm your email first. Check your inbox, and your spam folder, for the link we sent.",
      );
    }
    if (code === "INVALID_EMAIL_OR_PASSWORD") {
      throw errors.domain("That email and password do not match an account.");
    }
    throw error;
  }
}

export async function signOutAccount(request: RequestInfo): Promise<void> {
  await getAuth().api.signOut({ headers: request.headers });
}
