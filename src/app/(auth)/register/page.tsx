import type { Metadata } from "next";
import Link from "next/link";
import { RegisterForm } from "@/modules/accounts";

export const metadata: Metadata = { title: "Create an account" };

export default function RegisterPage() {
  return (
    <div className="grid gap-6">
      <h1 className="text-3xl font-extrabold text-fg-strong">Create an account</h1>
      <RegisterForm />
      <p className="text-sm text-muted">
        Already have an account?{" "}
        <Link href="/sign-in" className="text-link underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </div>
  );
}
