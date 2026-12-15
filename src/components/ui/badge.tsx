import type { ReactNode } from "react";
import { cx } from "@/lib/cx";
import { Icon, type IconName } from "./icon";

export type BadgeTone = "neutral" | "info" | "success" | "warning" | "danger";

const tones: Record<BadgeTone, { classes: string; icon: IconName | null }> = {
  neutral: { classes: "border-border text-fg", icon: null },
  info: { classes: "border-info text-info", icon: "info" },
  success: { classes: "border-success text-success", icon: "check-circle" },
  warning: { classes: "border-warning text-warning", icon: "alert-triangle" },
  danger: { classes: "border-danger text-danger", icon: "alert-circle" },
};

export function Badge({
  tone = "neutral",
  icon,
  children,
}: {
  tone?: BadgeTone;
  icon?: IconName | null;
  children: ReactNode;
}) {
  const style = tones[tone];
  const shownIcon = icon === undefined ? style.icon : icon;

  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 rounded-full border bg-raised px-2.5 py-0.5 text-xs font-medium",
        style.classes,
      )}
    >
      {shownIcon ? <Icon name={shownIcon} className="size-3.5 shrink-0" /> : null}
      {children}
    </span>
  );
}

// A status always shows its icon and its words, so it never relies on color alone.
export function StatusBadge({ tone, children }: { tone: BadgeTone; children: ReactNode }) {
  return <Badge tone={tone}>{children}</Badge>;
}
