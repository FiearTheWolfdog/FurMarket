import type { ElementType, ReactNode } from "react";
import { cx } from "@/lib/cx";

export function Card({
  as: Component = "div",
  className,
  children,
}: {
  as?: ElementType;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Component className={cx("rounded-xl border border-border bg-raised p-5", className)}>
      {children}
    </Component>
  );
}

// Pick the heading level that fits the page outline; the look stays the same.
export function CardTitle({
  as: Component = "h2",
  children,
}: {
  as?: "h2" | "h3" | "h4";
  children: ReactNode;
}) {
  return <Component className="text-lg font-bold text-fg-strong">{children}</Component>;
}

export function CardDescription({ children }: { children: ReactNode }) {
  return <p className="mt-1 text-sm text-muted">{children}</p>;
}
