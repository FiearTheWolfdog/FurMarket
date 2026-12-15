import { cx } from "@/lib/cx";

// TEMPORARY art: five paw pads that light up in turn. Always paired with a text label, which is
// read by screen readers and can be shown to everyone with `showLabel`. Standalone spinners
// announce themselves (role="status"); inside a button, where the button's own name already
// changes, pass `announce={false}`.
export function Spinner({
  label = "Loading",
  showLabel = false,
  announce = true,
  className,
}: {
  label?: string;
  showLabel?: boolean;
  announce?: boolean;
  className?: string;
}) {
  return (
    <span
      {...(announce ? { role: "status" } : {})}
      className={cx("inline-flex items-center gap-2", className)}
    >
      <svg
        aria-hidden="true"
        focusable="false"
        viewBox="0 0 64 64"
        fill="currentColor"
        className="paw-spinner size-6 shrink-0"
      >
        <ellipse cx="32" cy="43" rx="15" ry="12" />
        <ellipse cx="15" cy="28" rx="6" ry="8" transform="rotate(-20 15 28)" />
        <ellipse cx="26" cy="17" rx="6" ry="8.5" transform="rotate(-6 26 17)" />
        <ellipse cx="38" cy="17" rx="6" ry="8.5" transform="rotate(6 38 17)" />
        <ellipse cx="49" cy="28" rx="6" ry="8" transform="rotate(20 49 28)" />
      </svg>
      <span className={showLabel ? undefined : "sr-only"}>{label}</span>
    </span>
  );
}
