import { z } from "zod";
import { isStaff, isUser, type Actor } from "@/server/authz/actor";
import { AppError, errors, type ErrorCode, type FieldErrors } from "./errors";
import { registerOperation, type Access } from "./registry";

export interface ActionContext {
  actor: Actor;
  headers: Headers;
  ip: string;
  requestId: string;
}

export interface RateLimitRule {
  window: number;
  max: number;
}

export type ActionResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      error: {
        code: ErrorCode;
        message: string;
        fieldErrors?: FieldErrors;
        retryAfter?: number;
      };
    };

export interface ActionConfig<S extends z.ZodType, R> {
  name: string;
  access: Access;
  input: S;
  rateLimit?: {
    /** Applied before the input is parsed, so abusive traffic is cheap to turn away. */
    ip?: RateLimitRule;
    /** Applied after validation, keyed by something in the input or the signed-in user. */
    subject?: { rule: RateLimitRule; key: (input: z.output<S>, context: ActionContext) => string };
  };
  handler: (context: ActionContext, input: z.output<S>) => Promise<R>;
}

export interface ActionDeps {
  getContext(): Promise<ActionContext>;
  consumeRateLimit(
    key: string,
    rule: RateLimitRule,
  ): Promise<{ allowed: boolean; retryAfter: number | null }>;
  logError(details: { requestId: string; action: string; error: unknown }): void;
  /** Re-throws framework control-flow errors such as redirects. */
  rethrow(error: unknown): void;
}

// Exhaustive on purpose: adding an access level to the registry fails to compile here until its
// rule is written, so a new level can never fall through as "any signed-in user".
function assertAccess(access: Access, actor: Actor) {
  switch (access) {
    case "public":
      return;
    case "user":
      if (!isUser(actor)) throw errors.unauthenticated();
      return;
    case "staff":
      if (!isUser(actor)) throw errors.unauthenticated();
      if (!isStaff(actor)) throw errors.notFound();
      return;
    default: {
      const unhandled: never = access;
      throw new Error(`No rule for access level "${String(unhandled)}"`);
    }
  }
}

// Zod reports problems with specific fields per field, and problems with the object as a whole
// (for example an unrecognized key) under `_form`.
function toFieldErrors(error: z.ZodError): FieldErrors {
  const flat = z.flattenError(error);
  const result: FieldErrors = {};
  for (const [field, messages] of Object.entries(flat.fieldErrors as Record<string, string[]>)) {
    if (messages.length > 0) result[field] = messages;
  }
  if (flat.formErrors.length > 0) result._form = flat.formErrors;
  return result;
}

export function createActionFactory(deps: ActionDeps) {
  return function defineAction<S extends z.ZodType, R>(config: ActionConfig<S, R>) {
    registerOperation(config.name, config.access);

    async function enforce(scope: string, key: string, rule: RateLimitRule) {
      const result = await deps.consumeRateLimit(`${config.name}:${scope}:${key}`, rule);
      if (!result.allowed) throw errors.rateLimited(result.retryAfter);
    }

    return async function action(rawInput: unknown): Promise<ActionResult<R>> {
      let requestId = "unknown";
      try {
        const context = await deps.getContext();
        requestId = context.requestId;

        assertAccess(config.access, context.actor);
        if (config.rateLimit?.ip) await enforce("ip", context.ip, config.rateLimit.ip);

        const parsed = config.input.safeParse(rawInput);
        if (!parsed.success) throw errors.validation(toFieldErrors(parsed.error));

        const subject = config.rateLimit?.subject;
        if (subject) await enforce("subject", subject.key(parsed.data, context), subject.rule);

        return { ok: true, data: await config.handler(context, parsed.data) };
      } catch (error) {
        deps.rethrow(error);

        if (error instanceof AppError) {
          return {
            ok: false,
            error: {
              code: error.code,
              message: error.message,
              ...(error.fieldErrors ? { fieldErrors: error.fieldErrors } : {}),
              ...(error.retryAfter !== undefined ? { retryAfter: error.retryAfter } : {}),
            },
          };
        }

        deps.logError({ requestId, action: config.name, error });
        return {
          ok: false,
          error: {
            code: "INTERNAL",
            message: `Something went wrong. If it keeps happening, quote reference ${requestId}.`,
          },
        };
      }
    };
  };
}
