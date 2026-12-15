import type { Metadata } from "next";
import Link from "next/link";
import { PageContainer } from "@/components/layout/page-container";
import { Alert } from "@/components/ui/alert";

export const metadata: Metadata = { title: "Terms of Service (draft)" };

export default function TermsPage() {
  return (
    <PageContainer className="grid gap-5">
      <h1 className="text-3xl font-extrabold text-fg-strong">Terms of Service (draft)</h1>
      <Alert tone="info">
        This is a working draft for testing. It has not been reviewed by legal counsel and will be
        replaced before FurMarket opens to the public.
      </Alert>
      <p>These are the rules the platform is being built around:</p>
      <ul className="list-disc space-y-2 pl-6">
        <li>FurMarket is for people 13 and older. Under 18, a parent or guardian must agree.</li>
        <li>Only safe-for-work content is allowed.</li>
        <li>
          FurMarket does not process, hold, or protect payments. Clients and creators arrange
          payment directly between themselves.
        </li>
        <li>Creators must have the rights to everything they upload.</li>
      </ul>
      <Link href="/register" className="text-link underline underline-offset-4">
        Back to sign-up
      </Link>
    </PageContainer>
  );
}
