import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui/alert";

export const metadata: Metadata = { title: "Confirm your email" };

// Better Auth sends people here after they open the link in their confirmation email: with
// `confirmed=1` when it worked, or with an `error` parameter when the link is invalid or expired.
// The page cannot know more than that, so a visit with neither says so instead of claiming success.
export default async function VerifyEmailPage({ searchParams }: PageProps<"/verify-email">) {
  const { error, confirmed } = await searchParams;
  const failed = typeof error === "string" && error.length > 0;
  const succeeded = !failed && confirmed === "1";

  return (
    <div className="grid gap-6">
      <h1 className="text-3xl font-extrabold text-fg-strong">Confirm your email</h1>
      {failed ? (
        <Alert tone="error">
          That link is invalid or has expired. Sign in with your email and password and we will send
          you a new one.
        </Alert>
      ) : succeeded ? (
        <Alert tone="success">Your email is confirmed. You can sign in now.</Alert>
      ) : (
        <p className="text-muted">
          To confirm your email, open the link in the message we sent you. If you cannot find it,
          sign in and we will send a new one.
        </p>
      )}
      <div>
        <Link href="/sign-in" className="font-medium text-link underline underline-offset-4">
          Go to sign in
        </Link>
      </div>
    </div>
  );
}
