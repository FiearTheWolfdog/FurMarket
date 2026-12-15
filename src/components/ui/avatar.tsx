import { cx } from "@/lib/cx";

const sizes = { sm: "size-8 text-xs", md: "size-11 text-sm", lg: "size-16 text-xl" } as const;

export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? [words[0], words[words.length - 1]] : [words[0]];
  return (
    letters
      .map((word) => Array.from(word ?? "")[0] ?? "")
      .join("")
      .toUpperCase() || "?"
  );
}

// Shows the picture when there is one, otherwise the person's initials. With `decorative`, the
// name is already written next to it, so assistive technology skips the avatar.
export function Avatar({
  name,
  src,
  size = "md",
  decorative = false,
}: {
  name: string;
  src?: string | undefined;
  size?: keyof typeof sizes;
  decorative?: boolean;
}) {
  const shared = cx(
    "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-raised font-bold text-fg-strong select-none",
    sizes[size],
  );

  if (src) {
    return (
      <span className={shared}>
        {/* Plain img: avatars are small and same-origin; media optimization arrives in Phase 2. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={decorative ? "" : name} className="size-full object-cover" />
      </span>
    );
  }

  return (
    <span
      className={shared}
      {...(decorative ? { "aria-hidden": true } : { role: "img", "aria-label": name })}
    >
      {initialsOf(name)}
    </span>
  );
}
