import "server-only";
import { z } from "zod";
import { getDb } from "@/server/db/client";

const uuidShape = z.guid();

export async function userExists(userId: string): Promise<boolean> {
  // Better Auth's made-up user for an existing email has an id that is not a UUID. It can never
  // match a row, and Postgres would reject it outright instead of answering "no rows".
  if (!uuidShape.safeParse(userId).success) return false;
  const user = await getDb().user.findUnique({ where: { id: userId }, select: { id: true } });
  return user !== null;
}

// Used only to undo a half-finished registration, before the person has ever signed in.
export async function deleteUser(userId: string): Promise<void> {
  await getDb().user.delete({ where: { id: userId } });
}

// Removes accounts whose email was never confirmed within `olderThanDays`, together with the
// policy acceptances that would otherwise block the delete (the foreign key is RESTRICT), so the
// username and address become free again. The rows are locked first: a confirmation that arrives
// meanwhile either finishes before the lock, in which case the account is no longer a candidate,
// or waits until the delete is done. Staff accounts and accounts with audit history are left
// alone. Returns how many accounts were removed.
export async function deleteStaleUnverifiedUsers(
  olderThanDays: number,
  batch: number,
): Promise<number> {
  return getDb().$transaction(async (tx) => {
    const stale = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM users
      WHERE email_verified = false
        AND role = 'user'
        AND created_at < now() - make_interval(days => ${olderThanDays}::int)
        AND NOT EXISTS (SELECT 1 FROM audit_logs WHERE audit_logs.actor_id = users.id)
      ORDER BY created_at
      LIMIT ${batch}
      FOR UPDATE SKIP LOCKED`;
    if (stale.length === 0) return 0;

    const ids = stale.map((row) => row.id);
    await tx.$executeRaw`DELETE FROM policy_acceptances WHERE user_id = ANY(${ids}::uuid[])`;
    return tx.$executeRaw`DELETE FROM users WHERE id = ANY(${ids}::uuid[])`;
  });
}

export async function findAccountSummary(userId: string) {
  return getDb().user.findUnique({
    where: { id: userId },
    select: {
      email: true,
      emailVerified: true,
      ageGroup: true,
      profile: { select: { username: true, displayName: true, visibility: true } },
    },
  });
}
