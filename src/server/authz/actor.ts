export type StaffRole = "user" | "moderator" | "admin";
export type AgeGroup = "ADULT" | "TEEN_13_17";

export type Actor =
  | { kind: "anonymous" }
  | { kind: "user"; userId: string; staffRole: StaffRole; ageGroup: AgeGroup };

export type UserActor = Extract<Actor, { kind: "user" }>;

export const anonymous: Actor = { kind: "anonymous" };

export function isUser(actor: Actor): actor is UserActor {
  return actor.kind === "user";
}

export function isStaff(actor: Actor): actor is UserActor {
  return actor.kind === "user" && (actor.staffRole === "moderator" || actor.staffRole === "admin");
}
