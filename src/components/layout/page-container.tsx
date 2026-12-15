import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

const widths = { sm: "max-w-md", md: "max-w-2xl", lg: "max-w-5xl" } as const;

// The one place that decides how wide page content is and how much room it has at the edges, so
// every page lines up with the header and footer.
export function PageContainer({
  width = "md",
  className,
  children,
}: {
  width?: keyof typeof widths;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cx("mx-auto w-full px-4 py-10 sm:px-6 sm:py-14", widths[width], className)}>
      {children}
    </div>
  );
}
