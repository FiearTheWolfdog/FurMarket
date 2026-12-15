import { beforeEach, describe, expect, it, vi } from "vitest";
import { getAuth } from "@/server/auth/auth";
import { getActorFromHeaders } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { deleteStaleUnverifiedUsers } from "@/modules/accounts/repository";
import {
  REGISTRATION_MIN_DURATION_MS,
  UNVERIFIED_ACCOUNT_DAYS,
  pruneStaleUnverifiedAccounts,
  registerAccount,
  registerAccountPaced,
  signInAccount,
  signOutAccount,
} from "@/modules/accounts/service";
import { clearMailbox, linkIn, readMailbox, waitForMail } from "../helpers/mailbox";
import { resetData } from "../helpers/db";

const db = () => getDb();
const request = () => ({ headers: new Headers() });

const fox = {
  displayName: "Fox",
  username: "fox_girl",
  email: "fox@example.com",
  password: "correct horse battery",
  ageGroup: "ADULT" as const,
  acceptTerms: "on" as const,
};

beforeEach(async () => {
  await resetData();
  clearMailbox();
});

async function verifyEmailOf(email: string) {
  const mail = await waitForMail((m) => m.to === email && m.subject.includes("Confirm"));
  const token = new URL(linkIn(mail)).searchParams.get("token");
  if (!token) throw new Error("verification link has no token");
  await getAuth().api.verifyEmail({ query: { token }, headers: new Headers() });
}

describe("registration", () => {
  it("creates the user, credential, profile, and policy acceptances, then emails a link", async () => {
    await registerAccount(request(), fox);

    const user = await db().user.findUniqueOrThrow({
      where: { email: fox.email },
      include: { profile: true, accounts: true, policyAcceptances: true },
    });
    expect(user).toMatchObject({
      name: "Fox",
      emailVerified: false,
      role: "user",
      ageGroup: "ADULT",
      deletedAt: null,
    });
    expect(user.ageAffirmedAt).toBeInstanceOf(Date);
    expect(user.profile).toMatchObject({
      username: "fox_girl",
      usernameLower: "fox_girl",
      displayName: "Fox",
      visibility: "PUBLIC",
      searchIndexable: false,
    });
    expect(user.accounts).toHaveLength(1);
    expect(user.accounts[0]?.providerId).toBe("credential");
    expect(user.accounts[0]?.password).toMatch(/^\$argon2id\$/);
    expect(user.policyAcceptances.map((p) => `${p.policyKey}:${p.version}`).sort()).toEqual([
      "PRIVACY:draft-1",
      "TERMS:draft-1",
    ]);

    const mail = await waitForMail((m) => m.to === fox.email);
    expect(mail.subject).toBe("Confirm your email for FurMarket");
    expect(linkIn(mail)).toContain("/api/auth/verify-email?token=");
    expect(new URL(linkIn(mail)).searchParams.get("callbackURL")).toBe("/verify-email?confirmed=1");
  });

  it("starts teen accounts as visible to signed-in members only (D-26)", async () => {
    await registerAccount(request(), { ...fox, ageGroup: "TEEN_13_17" });

    const user = await db().user.findUniqueOrThrow({
      where: { email: fox.email },
      include: { profile: true },
    });
    expect(user.ageGroup).toBe("TEEN_13_17");
    expect(user.profile).toMatchObject({ visibility: "SIGNED_IN", searchIndexable: false });
  });

  it("refuses a username that is taken, in any casing, and creates nothing", async () => {
    await registerAccount(request(), fox);

    await expect(
      registerAccount(request(), { ...fox, email: "wolf@example.com", username: "FOX_GIRL" }),
    ).rejects.toMatchObject({
      code: "DOMAIN",
      fieldErrors: { username: ["That username is taken."] },
    });
    expect(await db().user.count()).toBe(1);
  });

  it("never leaves a user without a profile when two sign-ups race for one username", async () => {
    const outcomes = await Promise.allSettled([
      registerAccount(request(), { ...fox, email: "one@example.com" }),
      registerAccount(request(), { ...fox, email: "two@example.com" }),
    ]);

    expect(outcomes.filter((o) => o.status === "fulfilled")).toHaveLength(1);
    const failure = outcomes.find((o) => o.status === "rejected");
    expect(failure).toMatchObject({ reason: { code: "DOMAIN" } });
    expect(await db().user.count()).toBe(1);
    expect(await db().profile.count()).toBe(1);
    expect(await db().user.count({ where: { profile: null } })).toBe(0);
  });

  it("answers an existing email exactly like a new one, and warns the real owner instead", async () => {
    await registerAccount(request(), fox);
    clearMailbox();

    await expect(
      registerAccount(request(), {
        ...fox,
        displayName: "Impostor",
        username: "someone_else",
        password: "a completely different password",
      }),
    ).resolves.toBeUndefined();

    expect(await db().user.count()).toBe(1);
    expect(await db().profile.findUnique({ where: { usernameLower: "someone_else" } })).toBeNull();

    const notice = await waitForMail((m) => m.to === fox.email);
    expect(notice.subject).toMatch(/Someone tried to create/);
    expect(notice.text).toContain("/sign-in");
    expect(readMailbox().filter((m) => m.subject.includes("Confirm"))).toHaveLength(0);
  });
});

describe("confirmation emails", () => {
  it("never repeat what the registrant typed, because the address is not yet proven theirs", async () => {
    await registerAccount(request(), { ...fox, displayName: "Zorblax Prime" });

    const mail = await waitForMail((m) => m.to === fox.email && m.subject.includes("Confirm"));
    expect(mail.text).not.toContain("Zorblax");
    expect(mail.html).not.toContain("Zorblax");
    expect(mail.text).not.toContain(fox.username);
  });

  it("are limited per address, however they are requested, without affecting other addresses", async () => {
    await registerAccount(request(), fox);
    for (let attempt = 0; attempt < 7; attempt++) {
      await signInAccount(request(), { email: fox.email, password: fox.password }).catch(
        () => undefined,
      );
    }

    await vi.waitFor(() => expect(confirmationsTo(fox.email)).toHaveLength(5), {
      timeout: 5_000,
      interval: 25,
    });
    // Give any extra email that was wrongly let through time to show up.
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(confirmationsTo(fox.email)).toHaveLength(5);

    const other = { ...fox, email: "wolf@example.com", username: "wolf_boy" };
    await registerAccount(request(), other);
    await waitForMail((m) => m.to === other.email && m.subject.includes("Confirm"));
  });
});

const confirmationsTo = (email: string) =>
  readMailbox().filter((m) => m.to === email && m.subject.includes("Confirm"));

describe("expired unconfirmed accounts", () => {
  const day = 86_400_000;
  const person = (name: string) => ({
    ...fox,
    email: `${name}@example.com`,
    username: `${name}_user`,
  });
  const created = async (name: string, ageInDays: number) => {
    await registerAccount(request(), person(name));
    await db().user.update({
      where: { email: person(name).email },
      data: { createdAt: new Date(Date.now() - ageInDays * day) },
    });
  };
  const exists = async (name: string) =>
    (await db().user.findUnique({ where: { email: person(name).email } })) !== null;

  beforeEach(() => {
    // Registration clears expired accounts about one time in a hundred. Pin it off here, so the
    // accounts these tests set up cannot be removed by an unrelated registration.
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    return () => vi.restoreAllMocks();
  });

  it("removes only accounts never confirmed within the time allowed, and frees their username and address", async () => {
    await created("stale", UNVERIFIED_ACCOUNT_DAYS + 1);
    await created("recent", UNVERIFIED_ACCOUNT_DAYS - 1);
    await created("confirmed", 30);
    await verifyEmailOf(person("confirmed").email);
    await created("staff", 30);
    await db().user.update({
      where: { email: person("staff").email },
      data: { role: "moderator" },
    });
    await created("audited", 30);
    const audited = await db().user.findUniqueOrThrow({
      where: { email: person("audited").email },
    });
    await db().auditLog.create({ data: { actorId: audited.id, action: "test.event" } });

    expect(await pruneStaleUnverifiedAccounts()).toBe(1);

    expect(await exists("stale")).toBe(false);
    for (const kept of ["recent", "confirmed", "staff", "audited"]) {
      expect(await exists(kept), `${kept} must be kept`).toBe(true);
    }
    // Nothing is left behind by the account that was removed, and nobody else lost anything.
    expect(await db().profile.count({ where: { username: "stale_user" } })).toBe(0);
    expect(await db().profile.count()).toBe(4);
    expect(await db().policyAcceptance.count()).toBe(8);
    expect(await db().session.count()).toBe(0);

    // The name and the address can be registered again.
    await registerAccount(request(), person("stale"));
    expect(await exists("stale")).toBe(true);
  });

  it("works through them in bounded batches", async () => {
    for (const name of ["a", "b", "c", "d", "e"]) await created(name, UNVERIFIED_ACCOUNT_DAYS + 2);

    const removed = [
      await deleteStaleUnverifiedUsers(UNVERIFIED_ACCOUNT_DAYS, 2),
      await deleteStaleUnverifiedUsers(UNVERIFIED_ACCOUNT_DAYS, 2),
      await deleteStaleUnverifiedUsers(UNVERIFIED_ACCOUNT_DAYS, 2),
      await deleteStaleUnverifiedUsers(UNVERIFIED_ACCOUNT_DAYS, 2),
    ];

    expect(removed).toEqual([2, 2, 1, 0]);
    expect(await db().user.count()).toBe(0);
  });

  it("never half-deletes an account that is confirmed while the clean-up is running", async () => {
    // Confirm and clean up at the same moment, with a fresh stale account each round. Either one
    // can win; what must never happen is a confirmed account that lost its policy acceptances.
    for (let round = 0; round < 8; round++) {
      const name = `racer${round}`;
      await created(name, UNVERIFIED_ACCOUNT_DAYS + 1);
      const racer = await db().user.findUniqueOrThrow({ where: { email: person(name).email } });

      await Promise.allSettled([
        db().user.update({ where: { id: racer.id }, data: { emailVerified: true } }),
        pruneStaleUnverifiedAccounts(),
      ]);

      const after = await db().user.findUnique({
        where: { id: racer.id },
        include: { profile: true },
      });
      const acceptances = await db().policyAcceptance.count({ where: { userId: racer.id } });
      if (after) {
        expect(after.emailVerified, `round ${round}`).toBe(true);
        expect(after.profile, `round ${round}`).not.toBeNull();
        expect(acceptances, `round ${round}`).toBe(2);
      } else {
        expect(acceptances, `round ${round}`).toBe(0);
        expect(await db().profile.count({ where: { userId: racer.id } })).toBe(0);
      }
    }
  });

  it("runs from a registration about one time in a hundred, and never changes its outcome", async () => {
    await created("old", UNVERIFIED_ACCOUNT_DAYS + 1);

    await registerAccount(request(), person("first"));
    expect(await exists("old")).toBe(true);

    vi.spyOn(Math, "random").mockReturnValue(0.005);
    await registerAccount(request(), person("second"));
    expect(await exists("old")).toBe(false);
    expect(await exists("second")).toBe(true);
  });
});

describe("registration timing", () => {
  // setTimeout can fire a millisecond or so early.
  const slack = 2;
  const timed = async (input: Parameters<typeof registerAccountPaced>[1]) => {
    const started = performance.now();
    await registerAccountPaced(request(), input).catch(() => undefined);
    return performance.now() - started;
  };

  it("takes at least the minimum whether the address is new, already registered, or the username is taken", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    const durations: Record<string, number[]> = { new: [], existing: [], "username taken": [] };

    for (let round = 0; round < 4; round++) {
      const email = `pace${round}@example.com`;
      durations.new?.push(await timed({ ...fox, email, username: `pace_${round}` }));
      durations.existing?.push(await timed({ ...fox, email, username: `other_${round}` }));
      durations["username taken"]?.push(
        await timed({ ...fox, email: `third${round}@example.com`, username: `pace_${round}` }),
      );
    }

    // The unpaced work takes about 20 ms, so being held to the minimum is what makes these equal.
    for (const [outcome, values] of Object.entries(durations)) {
      for (const value of values) {
        expect(value, `${outcome} took ${value.toFixed(0)} ms`).toBeGreaterThanOrEqual(
          REGISTRATION_MIN_DURATION_MS - slack,
        );
      }
    }
    vi.restoreAllMocks();
  });

  it("does not change what registration does, only how long it takes", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    await registerAccountPaced(request(), fox);

    expect(await db().user.count()).toBe(1);
    await expect(
      registerAccountPaced(request(), { ...fox, email: "wolf@example.com" }),
    ).rejects.toMatchObject({ fieldErrors: { username: ["That username is taken."] } });
    vi.restoreAllMocks();
  });
});

describe("what a sign-up request can never set", () => {
  it("rejects an invalid age group even when Better Auth is called directly", async () => {
    await expect(
      getAuth().api.signUpEmail({
        body: {
          name: "X",
          email: "x@example.com",
          password: "long enough password",
          ageGroup: "UNDER_13",
        } as never,
        headers: new Headers(),
      }),
    ).rejects.toThrow();
    expect(await db().user.count()).toBe(0);
  });

  it("ignores or rejects role and verification fields smuggled into the body", async () => {
    await getAuth()
      .api.signUpEmail({
        body: {
          name: "Eve",
          email: "eve@example.com",
          password: "long enough password",
          ageGroup: "ADULT",
          role: "admin",
          emailVerified: true,
        } as never,
        headers: new Headers(),
      })
      .catch(() => null);

    for (const user of await db().user.findMany()) {
      expect(user.role).toBe("user");
      expect(user.emailVerified).toBe(false);
    }
  });
});

describe("sign-in", () => {
  it("refuses unverified accounts and sends a fresh link", async () => {
    await registerAccount(request(), fox);
    await waitForMail((m) => m.to === fox.email);

    await expect(
      signInAccount(request(), { email: fox.email, password: fox.password }),
    ).rejects.toMatchObject({
      code: "DOMAIN",
      message: expect.stringContaining("Confirm your email"),
    });
    await vi.waitFor(
      () => {
        const links = readMailbox().filter((m) => m.subject.includes("Confirm"));
        expect(links.length).toBeGreaterThanOrEqual(2);
      },
      { timeout: 5_000, interval: 25 },
    );
    for (const mail of readMailbox().filter((m) => m.subject.includes("Confirm"))) {
      const callback = new URL(linkIn(mail)).searchParams.get("callbackURL");
      expect(callback).toBe("/verify-email?confirmed=1");
    }
  });

  it("does not reveal which part of a sign-in was wrong", async () => {
    await registerAccount(request(), fox);

    const wrongPassword = await signInAccount(request(), {
      email: fox.email,
      password: "definitely not the password",
    }).catch((error: unknown) => error);
    const unknownEmail = await signInAccount(request(), {
      email: "nobody@example.com",
      password: "definitely not the password",
    }).catch((error: unknown) => error);

    expect(wrongPassword).toMatchObject({ code: "DOMAIN" });
    expect((wrongPassword as Error).message).toBe((unknownEmail as Error).message);
    expect((wrongPassword as Error).message).not.toMatch(/verify|confirm|exists|found/i);
  });

  it("signs in after verification, resolves the actor from the session cookie, and signs out", async () => {
    await registerAccount(request(), fox);
    await verifyEmailOf(fox.email);
    const user = await db().user.findUniqueOrThrow({ where: { email: fox.email } });
    expect(user.emailVerified).toBe(true);

    await expect(
      signInAccount(request(), { email: fox.email, password: fox.password }),
    ).resolves.toBeUndefined();

    const { headers: responseHeaders } = await getAuth().api.signInEmail({
      body: { email: fox.email, password: fox.password },
      headers: new Headers(),
      returnHeaders: true,
    });
    const cookie = responseHeaders
      .getSetCookie()
      .map((entry) => entry.split(";")[0])
      .join("; ");
    const signedIn = new Headers({ cookie });

    expect(await getActorFromHeaders(signedIn)).toEqual({
      kind: "user",
      userId: user.id,
      staffRole: "user",
      ageGroup: "ADULT",
    });
    expect(await getActorFromHeaders(new Headers())).toEqual({ kind: "anonymous" });

    await signOutAccount({ headers: signedIn });
    expect(await getActorFromHeaders(signedIn)).toEqual({ kind: "anonymous" });
  });
});
