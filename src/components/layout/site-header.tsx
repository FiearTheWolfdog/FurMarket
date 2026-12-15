import { Logo } from "@/components/brand/logo";
import { ButtonLink } from "@/components/ui/button";
import { getActorOrAnonymous } from "@/server/auth/session";
import { getLogger } from "@/server/logging/logger";
import { getAccountSummary, signOutFormAction } from "@/modules/accounts";
import { UserMenu } from "./user-menu";

// The name shown in the menu. If it cannot be loaded the header still renders: a header that
// fails would take every page down with it.
async function displayNameOf(userId: string): Promise<string> {
  try {
    return (await getAccountSummary(userId))?.profile?.displayName ?? "Account";
  } catch (error) {
    getLogger().error({ err: error }, "Could not load the display name for the header");
    return "Account";
  }
}

export async function SiteHeader() {
  const actor = await getActorOrAnonymous();
  const displayName = actor.kind === "user" ? await displayNameOf(actor.userId) : null;

  return (
    <header className="border-b border-border bg-chrome">
      <div className="mx-auto flex min-h-16 w-full max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-1 sm:px-6">
        <Logo />
        <nav aria-label="Account" className="ml-auto flex items-center gap-1 sm:gap-2">
          {displayName ? (
            <UserMenu displayName={displayName} signOutAction={signOutFormAction} />
          ) : (
            <>
              <ButtonLink href="/sign-in" variant="ghost">
                Sign in
              </ButtonLink>
              <ButtonLink href="/register">Create account</ButtonLink>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
