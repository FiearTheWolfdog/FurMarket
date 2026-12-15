import "server-only";
import { findAccountSummary } from "./repository";

export async function getAccountSummary(userId: string) {
  return findAccountSummary(userId);
}
