import { describe, expect, it } from "vitest";
import { registerSchema, signInSchema } from "./schemas";

const valid = {
  displayName: "Fox",
  username: "fox_girl",
  email: "  Fox@Example.COM ",
  password: "a-long-enough-password",
  ageGroup: "ADULT",
  acceptTerms: "on",
};

describe("registerSchema", () => {
  it("accepts valid input and normalizes the email", () => {
    const parsed = registerSchema.parse(valid);
    expect(parsed.email).toBe("fox@example.com");
    expect(parsed.username).toBe("fox_girl");
  });

  it("accepts both age groups but nothing else (under-13 sign-up is not possible)", () => {
    expect(registerSchema.safeParse({ ...valid, ageGroup: "TEEN_13_17" }).success).toBe(true);
    for (const ageGroup of ["UNDER_13", "CHILD", "adult", "", undefined]) {
      expect(registerSchema.safeParse({ ...valid, ageGroup }).success).toBe(false);
    }
  });

  it("requires accepting the terms", () => {
    expect(registerSchema.safeParse({ ...valid, acceptTerms: undefined }).success).toBe(false);
    expect(registerSchema.safeParse({ ...valid, acceptTerms: "off" }).success).toBe(false);
  });

  it("enforces password length without composition rules", () => {
    expect(registerSchema.safeParse({ ...valid, password: "short" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...valid, password: "x".repeat(129) }).success).toBe(false);
    expect(registerSchema.safeParse({ ...valid, password: "alllowercaseletters" }).success).toBe(
      true,
    );
  });

  it("rejects unknown keys so nothing like a role can be smuggled in", () => {
    for (const extra of [
      { role: "admin" },
      { emailVerified: true },
      { ageAffirmedAt: "2000-01-01" },
    ]) {
      expect(registerSchema.safeParse({ ...valid, ...extra }).success).toBe(false);
    }
  });

  it("reports an error per field", () => {
    const result = registerSchema.safeParse({ ...valid, email: "nope", username: "x" });
    expect(result.success).toBe(false);
    const fields = result.error?.issues.map((issue) => String(issue.path[0]));
    expect(fields).toEqual(expect.arrayContaining(["email", "username"]));
  });
});

describe("signInSchema", () => {
  it("normalizes the email and requires a password", () => {
    expect(signInSchema.parse({ email: " A@B.co ", password: "x" }).email).toBe("a@b.co");
    expect(signInSchema.safeParse({ email: "a@b.co", password: "" }).success).toBe(false);
  });

  it("rejects unknown keys", () => {
    expect(signInSchema.safeParse({ email: "a@b.co", password: "x", role: "admin" }).success).toBe(
      false,
    );
  });
});
