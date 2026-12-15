import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { anonymous, type Actor } from "@/server/authz/actor";
import { errors } from "./errors";
import { registeredOperations } from "./registry";
import { createActionFactory, type ActionContext, type ActionDeps } from "./runner";

const member: Actor = { kind: "user", userId: "u1", staffRole: "user", ageGroup: "ADULT" };
const moderator: Actor = { kind: "user", userId: "u2", staffRole: "moderator", ageGroup: "ADULT" };

function setup(actor: Actor = anonymous, overrides: Partial<ActionDeps> = {}) {
  const context: ActionContext = {
    actor,
    headers: new Headers(),
    ip: "203.0.113.9",
    requestId: "req-1",
  };
  const mocks = {
    getContext: vi.fn(async () => context),
    consumeRateLimit: vi.fn(async () => ({ allowed: true, retryAfter: null })),
    logError: vi.fn(),
    rethrow: vi.fn(),
  };
  return { deps: mocks, defineAction: createActionFactory({ ...mocks, ...overrides }) };
}

const input = z.strictObject({ name: z.string().min(2, "Too short") });

let counter = 0;
const unique = (prefix: string) => `${prefix}.${++counter}`;

describe("defineAction access control", () => {
  it("lets anyone run a public action", async () => {
    const { defineAction } = setup();
    const action = defineAction({
      name: unique("t.public"),
      access: "public",
      input,
      handler: async (_ctx, value) => value.name,
    });
    expect(await action({ name: "Fox" })).toEqual({ ok: true, data: "Fox" });
  });

  it("asks anonymous visitors to sign in for user actions, without running the handler", async () => {
    const { defineAction } = setup(anonymous);
    const handler = vi.fn(async () => "secret");
    const action = defineAction({ name: unique("t.user"), access: "user", input, handler });

    const result = await action({ name: "Fox" });
    expect(result).toMatchObject({ ok: false, error: { code: "UNAUTHENTICATED" } });
    expect(handler).not.toHaveBeenCalled();
  });

  it("hides staff actions from ordinary members behind a not-found", async () => {
    const { defineAction } = setup(member);
    const handler = vi.fn(async () => "secret");
    const action = defineAction({ name: unique("t.staff"), access: "staff", input, handler });

    expect(await action({ name: "Fox" })).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    });
    expect(handler).not.toHaveBeenCalled();
  });

  it("lets staff run staff actions", async () => {
    const { defineAction } = setup(moderator);
    const action = defineAction({
      name: unique("t.staff-ok"),
      access: "staff",
      input,
      handler: async () => "done",
    });
    expect(await action({ name: "Fox" })).toEqual({ ok: true, data: "done" });
  });

  it("asks anonymous visitors to sign in for staff actions as well", async () => {
    const { defineAction } = setup(anonymous);
    const handler = vi.fn(async () => "secret");
    const action = defineAction({ name: unique("t.staff-anon"), access: "staff", input, handler });

    expect(await action({ name: "Fox" })).toMatchObject({
      ok: false,
      error: { code: "UNAUTHENTICATED" },
    });
    expect(handler).not.toHaveBeenCalled();
  });

  it("fails closed for an access level it has no rule for, instead of letting members through", async () => {
    const { defineAction } = setup(member);
    const handler = vi.fn(async () => "secret");
    const action = defineAction({
      name: unique("t.mystery"),
      access: "owner" as never,
      input,
      handler,
    });

    expect(await action({ name: "Fox" })).toMatchObject({
      ok: false,
      error: { code: "INTERNAL" },
    });
    expect(handler).not.toHaveBeenCalled();
  });
});

describe("defineAction validation", () => {
  it("returns per-field errors and never calls the handler", async () => {
    const { defineAction } = setup();
    const handler = vi.fn(async () => "x");
    const action = defineAction({ name: unique("t.val"), access: "public", input, handler });

    const result = await action({ name: "F" });
    expect(result).toMatchObject({
      ok: false,
      error: { code: "VALIDATION", fieldErrors: { name: ["Too short"] } },
    });
    expect(handler).not.toHaveBeenCalled();
  });

  it("reports unrecognized keys under _form instead of dropping them silently", async () => {
    const { defineAction } = setup();
    const action = defineAction({
      name: unique("t.strict"),
      access: "public",
      input,
      handler: async () => "x",
    });

    const result = await action({ name: "Fox", role: "admin" });
    expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION" } });
    if (!result.ok) expect(result.error.fieldErrors?._form?.[0]).toMatch(/role/i);
  });
});

describe("defineAction rate limiting", () => {
  it("applies the IP limit before the input is even parsed", async () => {
    const consume = vi.fn(async () => ({ allowed: false, retryAfter: 120 }));
    const { defineAction } = setup(anonymous, { consumeRateLimit: consume });
    const handler = vi.fn(async () => "x");
    const name = unique("t.rl-ip");
    const action = defineAction({
      name,
      access: "public",
      input,
      rateLimit: { ip: { window: 60, max: 5 } },
      handler,
    });

    const result = await action({ definitely: "invalid" });
    expect(result).toMatchObject({ ok: false, error: { code: "RATE_LIMITED", retryAfter: 120 } });
    expect(consume).toHaveBeenCalledWith(`${name}:ip:203.0.113.9`, { window: 60, max: 5 });
    expect(handler).not.toHaveBeenCalled();
  });

  it("keys the subject limit from the validated input and blocks when exhausted", async () => {
    const consume = vi.fn(async (key: string) =>
      key.includes(":subject:")
        ? { allowed: false, retryAfter: 30 }
        : { allowed: true, retryAfter: null },
    );
    const { defineAction } = setup(anonymous, { consumeRateLimit: consume });
    const name = unique("t.rl-subject");
    const action = defineAction({
      name,
      access: "public",
      input,
      rateLimit: {
        ip: { window: 60, max: 5 },
        subject: { rule: { window: 60, max: 2 }, key: (value) => value.name },
      },
      handler: async () => "x",
    });

    const result = await action({ name: "Fox" });
    expect(result).toMatchObject({ ok: false, error: { code: "RATE_LIMITED" } });
    expect(consume).toHaveBeenCalledWith(`${name}:subject:Fox`, { window: 60, max: 2 });
  });

  it("explains how long to wait", async () => {
    const { defineAction } = setup(anonymous, {
      consumeRateLimit: async () => ({ allowed: false, retryAfter: 600 }),
    });
    const action = defineAction({
      name: unique("t.rl-msg"),
      access: "public",
      input,
      rateLimit: { ip: { window: 60, max: 1 } },
      handler: async () => "x",
    });
    const result = await action({ name: "Fox" });
    if (result.ok) throw new Error("expected a failure");
    expect(result.error.message).toContain("10 minutes");
  });
});

describe("defineAction error handling", () => {
  it("returns domain errors as they are", async () => {
    const { defineAction } = setup();
    const action = defineAction({
      name: unique("t.domain"),
      access: "public",
      input,
      handler: async () => {
        throw errors.domain("That username is taken.", { username: ["Taken"] });
      },
    });
    expect(await action({ name: "Fox" })).toEqual({
      ok: false,
      error: {
        code: "DOMAIN",
        message: "That username is taken.",
        fieldErrors: { username: ["Taken"] },
      },
    });
  });

  it("hides the cause of unexpected errors but logs it with the request id", async () => {
    const { defineAction, deps } = setup();
    const action = defineAction({
      name: unique("t.boom"),
      access: "public",
      input,
      handler: async () => {
        throw new Error("password=hunter2 at SELECT * FROM users");
      },
    });

    const result = await action({ name: "Fox" });
    if (result.ok) throw new Error("expected a failure");
    expect(result.error.code).toBe("INTERNAL");
    expect(result.error.message).toContain("req-1");
    expect(JSON.stringify(result)).not.toMatch(/hunter2|SELECT/);
    expect(deps.logError).toHaveBeenCalledOnce();
    expect(deps.logError.mock.calls[0]?.[0]).toMatchObject({ requestId: "req-1" });
  });

  it("lets framework control-flow errors such as redirects pass through", async () => {
    const redirect = Object.assign(new Error("NEXT_REDIRECT"), { digest: "NEXT_REDIRECT;..." });
    const { defineAction, deps } = setup(anonymous, {
      rethrow: (error: unknown) => {
        if (typeof error === "object" && error !== null && "digest" in error) throw error;
      },
    });
    const action = defineAction({
      name: unique("t.redirect"),
      access: "public",
      input,
      handler: async () => {
        throw redirect;
      },
    });

    await expect(action({ name: "Fox" })).rejects.toBe(redirect);
    expect(deps.logError).not.toHaveBeenCalled();
  });
});

describe("operation registry", () => {
  it("records every defined action with its access level", () => {
    const { defineAction } = setup();
    const name = unique("t.registered");
    defineAction({ name, access: "user", input, handler: async () => "x" });
    expect(registeredOperations().get(name)).toBe("user");
  });

  it("allows re-registering with the same access (hot reload) but not a different one", () => {
    const { defineAction } = setup();
    const name = unique("t.rereg");
    defineAction({ name, access: "public", input, handler: async () => "x" });
    expect(() =>
      defineAction({ name, access: "public", input, handler: async () => "y" }),
    ).not.toThrow();
    expect(() => defineAction({ name, access: "staff", input, handler: async () => "z" })).toThrow(
      /already registered/,
    );
  });
});
