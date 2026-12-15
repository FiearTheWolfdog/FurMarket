import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageContainer } from "@/components/layout/page-container";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/server/auth/session";
import { getAccountSummary, signOutFormAction } from "@/modules/accounts";

export const metadata: Metadata = { title: "Your account" };

const ageLabels = { ADULT: "18 or older", TEEN_13_17: "13 to 17" } as const;

export default async function AccountPage() {
  const actor = await requireUser("/account");
  const account = await getAccountSummary(actor.userId);
  if (!account?.profile) notFound();

  return (
    <PageContainer className="grid gap-6">
      <h1 className="text-3xl font-extrabold text-fg-strong">Your account</h1>
      <dl className="grid gap-3">
        <div>
          <dt className="text-sm text-muted">Display name</dt>
          <dd className="text-fg-strong">{account.profile.displayName}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted">Username</dt>
          <dd className="text-fg-strong">@{account.profile.username}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted">Email</dt>
          <dd className="text-fg-strong">{account.email}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted">Age group (private)</dt>
          <dd className="text-fg-strong">{ageLabels[account.ageGroup]}</dd>
        </div>
      </dl>
      <form action={signOutFormAction}>
        <Button type="submit" variant="secondary">
          Sign out
        </Button>
      </form>
    </PageContainer>
  );
}
