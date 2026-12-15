import type { Metadata } from "next";
import Link from "next/link";
import { safeReturnPath } from "@/lib/redirect";
import { SignInForm } from "@/modules/accounts";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  const { next } = await searchParams;
  const returnTo = typeof next === "string" ? safeReturnPath(next) : undefined;

  return (
    <div className="grid gap-6">
      <h1 className="text-3xl font-extrabold text-fg-strong">Sign in</h1>
      <SignInForm next={returnTo} />
      <p className="text-sm text-muted">
        New here?{" "}
        <Link href="/register" className="text-link underline underline-offset-4">
          Create an account
        </Link>
      </p>
    </div>
  );
}
