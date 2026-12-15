// TEMPORARY brand art. This folder is the single swap point for final artwork: replace the
// contents of these files and every use across the site (header, footer, empty states, the loading
// spinner) changes with it. Decorative only, so it is hidden from assistive technology.
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 64 64"
      fill="currentColor"
      className={className ?? "size-7"}
    >
      <ellipse cx="32" cy="43" rx="15" ry="12" />
      <ellipse cx="15" cy="28" rx="6" ry="8" transform="rotate(-20 15 28)" />
      <ellipse cx="26" cy="17" rx="6" ry="8.5" transform="rotate(-6 26 17)" />
      <ellipse cx="38" cy="17" rx="6" ry="8.5" transform="rotate(6 38 17)" />
      <ellipse cx="49" cy="28" rx="6" ry="8" transform="rotate(20 49 28)" />
    </svg>
  );
}
