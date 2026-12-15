import Link from "next/link";
import { PageContainer } from "@/components/layout/page-container";
import { ButtonLink } from "@/components/ui/button";
import { getActorOrAnonymous } from "@/server/auth/session";

export default async function HomePage() {
  const actor = await getActorOrAnonymous();

  return (
    <PageContainer className="flex min-h-[60dvh] flex-col justify-center gap-6">
      <p className="text-sm font-medium tracking-widest text-muted uppercase">Early development</p>
      <h1 className="text-4xl font-extrabold tracking-tight text-fg-strong sm:text-5xl">
        FurMarket
      </h1>
      <p className="text-lg leading-relaxed">
        A portfolio and commission marketplace for furry artists, makers, and the people who
        commission them. The platform is being built in phases. Right now you can create an account
        and sign in; nothing else is built yet.
      </p>
      <nav aria-label="Get started" className="flex flex-wrap items-center gap-4">
        {actor.kind === "user" ? (
          <ButtonLink href="/account" size="lg">
            Your account
          </ButtonLink>
        ) : (
          <>
            <ButtonLink href="/register" size="lg">
              Create an account
            </ButtonLink>
            <Link href="/sign-in" className="font-medium text-link underline underline-offset-4">
              Sign in
            </Link>
          </>
        )}
      </nav>
    </PageContainer>
  );
}
