"use client";

import { PageContainer } from "@/components/layout/page-container";
import { Button } from "@/components/ui/button";
import { getErrorDigest } from "@/lib/errors";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = getErrorDigest(error);

  return (
    <PageContainer className="flex min-h-[50dvh] flex-col justify-center gap-4">
      <h1 className="text-3xl font-extrabold text-fg-strong">Something went wrong</h1>
      <p>An unexpected problem stopped this page from loading. Trying again often fixes it.</p>
      {digest ? (
        <p className="text-sm text-muted">
          Error reference: <code>{digest}</code>
        </p>
      ) : null}
      <div>
        <Button onClick={() => retry()}>Try again</Button>
      </div>
    </PageContainer>
  );
}
