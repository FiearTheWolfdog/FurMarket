"use client";

import { Avatar } from "@/components/ui/avatar";
import { DropdownMenu, MenuFormButton, MenuLink } from "@/components/ui/dropdown-menu";

// Client-side only because the menu is interactive; the sign-out action is passed in by the
// server component that renders this, because client code never imports module internals.
export function UserMenu({
  displayName,
  signOutAction,
}: {
  displayName: string;
  signOutAction: () => Promise<void>;
}) {
  return (
    <DropdownMenu
      trigger={
        <>
          <Avatar name={displayName} size="sm" decorative />
          <span className="max-w-32 truncate">{displayName}</span>
        </>
      }
    >
      <MenuLink href="/account" icon="user">
        Your account
      </MenuLink>
      <MenuFormButton action={signOutAction} icon="log-out">
        Sign out
      </MenuFormButton>
    </DropdownMenu>
  );
}
