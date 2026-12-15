// TEMPORARY empty-state art: a trail of paw prints. See logo-mark.tsx for the swap-point note.
export function PawTrail({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 160 64"
      fill="currentColor"
      className={className ?? "h-16 w-40 text-border"}
    >
      <g transform="translate(6 24) scale(0.42)">
        <ellipse cx="32" cy="43" rx="15" ry="12" />
        <ellipse cx="15" cy="28" rx="6" ry="8" transform="rotate(-20 15 28)" />
        <ellipse cx="26" cy="17" rx="6" ry="8.5" transform="rotate(-6 26 17)" />
        <ellipse cx="38" cy="17" rx="6" ry="8.5" transform="rotate(6 38 17)" />
        <ellipse cx="49" cy="28" rx="6" ry="8" transform="rotate(20 49 28)" />
      </g>
      <g transform="translate(52 6) scale(0.42)">
        <ellipse cx="32" cy="43" rx="15" ry="12" />
        <ellipse cx="15" cy="28" rx="6" ry="8" transform="rotate(-20 15 28)" />
        <ellipse cx="26" cy="17" rx="6" ry="8.5" transform="rotate(-6 26 17)" />
        <ellipse cx="38" cy="17" rx="6" ry="8.5" transform="rotate(6 38 17)" />
        <ellipse cx="49" cy="28" rx="6" ry="8" transform="rotate(20 49 28)" />
      </g>
      <g transform="translate(98 26) scale(0.42)">
        <ellipse cx="32" cy="43" rx="15" ry="12" />
        <ellipse cx="15" cy="28" rx="6" ry="8" transform="rotate(-20 15 28)" />
        <ellipse cx="26" cy="17" rx="6" ry="8.5" transform="rotate(-6 26 17)" />
        <ellipse cx="38" cy="17" rx="6" ry="8.5" transform="rotate(6 38 17)" />
        <ellipse cx="49" cy="28" rx="6" ry="8" transform="rotate(20 49 28)" />
      </g>
    </svg>
  );
}
