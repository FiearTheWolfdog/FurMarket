import Link from "next/link";
import { cx } from "@/lib/cx";
import { pageItems } from "@/lib/pagination";
import { Icon } from "./icon";

const item =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-md px-3 font-medium transition-colors";

// Pages are real links, so they work without scripting, can be opened in a new tab, and can be
// bookmarked. The current page is marked with aria-current, not just a color.
export function Pagination({
  page,
  pageCount,
  hrefForPage,
  label = "Pagination",
}: {
  page: number;
  pageCount: number;
  hrefForPage: (page: number) => string;
  label?: string;
}) {
  if (pageCount <= 1) return null;
  const current = Math.min(Math.max(page, 1), pageCount);

  return (
    <nav aria-label={label}>
      <ul className="flex flex-wrap items-center gap-1">
        <li>
          {current > 1 ? (
            <Link
              href={hrefForPage(current - 1)}
              rel="prev"
              className={cx(item, "text-fg-strong hover:bg-raised")}
            >
              <Icon name="chevron-left" />
              Previous
            </Link>
          ) : (
            <span aria-disabled="true" className={cx(item, "text-muted")}>
              <Icon name="chevron-left" />
              Previous
            </span>
          )}
        </li>
        {pageItems(current, pageCount).map((entry, index) =>
          entry === "gap" ? (
            <li key={`gap-${index}`} aria-hidden="true" className={cx(item, "text-muted")}>
              &hellip;
            </li>
          ) : (
            <li key={entry}>
              <Link
                href={hrefForPage(entry)}
                aria-label={`Page ${entry}`}
                aria-current={entry === current ? "page" : undefined}
                className={cx(
                  item,
                  entry === current
                    ? "bg-primary text-primary-fg"
                    : "text-fg-strong hover:bg-raised",
                )}
              >
                {entry}
              </Link>
            </li>
          ),
        )}
        <li>
          {current < pageCount ? (
            <Link
              href={hrefForPage(current + 1)}
              rel="next"
              className={cx(item, "text-fg-strong hover:bg-raised")}
            >
              Next
              <Icon name="chevron-right" />
            </Link>
          ) : (
            <span aria-disabled="true" className={cx(item, "text-muted")}>
              Next
              <Icon name="chevron-right" />
            </span>
          )}
        </li>
      </ul>
    </nav>
  );
}
