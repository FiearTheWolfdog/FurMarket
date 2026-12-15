export type ErrorCode =
  | "VALIDATION"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "DOMAIN"
  | "INTERNAL";

export type FieldErrors = Record<string, string[]>;

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly fieldErrors: FieldErrors | undefined;
  readonly retryAfter: number | undefined;

  constructor(
    code: ErrorCode,
    message: string,
    details: { fieldErrors?: FieldErrors; retryAfter?: number } = {},
  ) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.fieldErrors = details.fieldErrors;
    this.retryAfter = details.retryAfter;
  }
}

export const errors = {
  validation: (fieldErrors: FieldErrors) =>
    new AppError("VALIDATION", "Please fix the highlighted fields.", { fieldErrors }),
  unauthenticated: () => new AppError("UNAUTHENTICATED", "Please sign in to continue."),
  forbidden: () => new AppError("FORBIDDEN", "You do not have access to do that."),
  notFound: () => new AppError("NOT_FOUND", "That could not be found."),
  conflict: (message: string) => new AppError("CONFLICT", message),
  rateLimited: (retryAfter: number | null) =>
    new AppError("RATE_LIMITED", rateLimitMessage(retryAfter), {
      ...(retryAfter !== null ? { retryAfter } : {}),
    }),
  domain: (message: string, fieldErrors?: FieldErrors) =>
    new AppError("DOMAIN", message, fieldErrors ? { fieldErrors } : {}),
};

function rateLimitMessage(retryAfter: number | null): string {
  if (retryAfter === null) return "Too many attempts. Please try again later.";
  const minutes = Math.ceil(retryAfter / 60);
  return minutes <= 1
    ? "Too many attempts. Please try again in a minute."
    : `Too many attempts. Please try again in ${minutes} minutes.`;
}
