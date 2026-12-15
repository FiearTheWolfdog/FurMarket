import "server-only";
import type { PrismaClient } from "@/generated/prisma/client";
import { getDb } from "@/server/db/client";

export type AgeGroupValue = "ADULT" | "TEEN_13_17";

// Anyone's profile starts out safe: not indexable by search engines, and teen accounts start out
// visible to signed-in members only (D-26). People can widen visibility later.
export function initialPrivacy(ageGroup: AgeGroupValue) {
  return {
    visibility: ageGroup === "TEEN_13_17" ? ("SIGNED_IN" as const) : ("PUBLIC" as const),
    searchIndexable: false,
  };
}

export async function isUsernameTaken(username: string, db: PrismaClient = getDb()) {
  const existing = await db.profile.findUnique({
    where: { usernameLower: username.toLowerCase() },
    select: { userId: true },
  });
  return existing !== null;
}

export async function createInitialProfile(
  input: {
    userId: string;
    username: string;
    displayName: string;
    ageGroup: AgeGroupValue;
    policyVersions: { policyKey: "TERMS" | "PRIVACY"; version: string }[];
  },
  db: PrismaClient = getDb(),
) {
  await db.$transaction([
    db.profile.create({
      data: {
        userId: input.userId,
        username: input.username,
        usernameLower: input.username.toLowerCase(),
        displayName: input.displayName,
        ...initialPrivacy(input.ageGroup),
      },
    }),
    db.policyAcceptance.createMany({
      data: input.policyVersions.map((policy) => ({ userId: input.userId, ...policy })),
    }),
  ]);
}

export async function findProfileByUserId(userId: string, db: PrismaClient = getDb()) {
  return db.profile.findUnique({
    where: { userId },
    select: { username: true, displayName: true, visibility: true },
  });
}
