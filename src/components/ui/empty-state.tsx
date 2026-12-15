import type { ReactNode } from "react";
import { PawTrail } from "@/components/brand/paw-trail";

// Every empty list explains what it is and what to do next; it is never just blank.
export function EmptyState({
  title,
  description,
  action,
  headingLevel = "h2",
}: {
  title: string;
  description: string;
  action?: ReactNode;
  headingLevel?: "h2" | "h3";
}) {
  const Heading = headingLevel;
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border px-6 py-12 text-center">
      <PawTrail />
      <Heading className="text-lg font-bold text-fg-strong">{title}</Heading>
      <p className="max-w-md text-muted">{description}</p>
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
