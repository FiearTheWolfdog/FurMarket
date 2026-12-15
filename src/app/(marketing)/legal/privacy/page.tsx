import type { Metadata } from "next";
import Link from "next/link";
import { PageContainer } from "@/components/layout/page-container";
import { Alert } from "@/components/ui/alert";

export const metadata: Metadata = { title: "Privacy Policy (draft)" };

export default function PrivacyPage() {
  return (
    <PageContainer className="grid gap-5">
      <h1 className="text-3xl font-extrabold text-fg-strong">Privacy Policy (draft)</h1>
      <Alert tone="info">
        This is a working draft for testing. It has not been reviewed by legal counsel and will be
        replaced before FurMarket opens to the public.
      </Alert>
      <p>This is how the platform is being built to handle personal information:</p>
      <ul className="list-disc space-y-2 pl-6">
        <li>
          We collect only what accounts need: an email address, a display name, and a username.
        </li>
        <li>
          We store an age group (adult, or 13 to 17), never a date of birth. It is never shown
          publicly.
        </li>
        <li>Your email address is never shown on your public profile.</li>
        <li>
          FurMarket sets two cookies: one that keeps you signed in, and one that remembers whether
          you chose the dark or light theme. There are no tracking or advertising cookies.
        </li>
      </ul>
      <Link href="/register" className="text-link underline underline-offset-4">
        Back to sign-up
      </Link>
    </PageContainer>
  );
}
