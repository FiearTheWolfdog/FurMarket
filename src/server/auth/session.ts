import "server-only";
import { headers } from "next/headers";
import { redirect, unstable_rethrow } from "next/navigation";
import { anonymous, type Actor, type StaffRole, type UserActor } from "@/server/authz/actor";
import { getLogger } from "@/server/logging/logger";
import { getAuth } from "./auth";

const staffRoles = new Set<string>(["user", "moderator", "admin"]);

export async function getActorFromHeaders(requestHeaders: Headers): Promise<Actor> {
  const session = await getAuth().api.getSession({ headers: requestHeaders });
  if (!session) return anonymous;

  const { user } = session;
  const role = user.role ?? "user";
  return {
    kind: "user",
    userId: user.id,
    staffRole: staffRoles.has(role) ? (role as StaffRole) : "user",
    ageGroup: user.ageGroup === "TEEN_13_17" ? "TEEN_13_17" : "ADULT",
  };
}

export async function getActor(): Promise<Actor> {
  return getActorFromHeaders(await headers());
}

// For parts of a page that only adapt to who is signed in (the header, the home page). If the
// session lookup fails they still render, as signed out, instead of taking the whole page down.
// Anything that protects data must use getActor or requireUser, which fail closed.
export async function getActorOrAnonymous(): Promise<Actor> {
  try {
    return await getActor();
  } catch (error) {
    unstable_rethrow(error);
    getLogger().error({ err: error }, "Could not read the session; showing the signed-out view");
    return anonymous;
  }
}

// For pages: redirect anonymous visitors to sign in, then come back.
export async function requireUser(returnTo: string): Promise<UserActor> {
  const actor = await getActor();
  if (actor.kind !== "user") {
    redirect(`/sign-in?next=${encodeURIComponent(returnTo)}`);
  }
  return actor;
}
