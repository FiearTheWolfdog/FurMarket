import type { ReactNode } from "react";
import { cx } from "@/lib/cx";
import { Icon, type IconName } from "./icon";

export type AlertTone = "error" | "success" | "warning" | "info";

// Meaning is carried by an icon and a spoken prefix as well as color, never by color alone.
const tones: Record<AlertTone, { icon: IconName; border: string; accent: string; spoken: string }> =
  {
    error: {
      icon: "alert-circle",
      border: "border-danger",
      accent: "text-danger",
      spoken: "Error",
    },
    success: {
      icon: "check-circle",
      border: "border-success",
      accent: "text-success",
      spoken: "Success",
    },
    warning: {
      icon: "alert-triangle",
      border: "border-warning",
      accent: "text-warning",
      spoken: "Warning",
    },
    info: { icon: "info", border: "border-info", accent: "text-info", spoken: "Note" },
  };

export function Alert({
  tone,
  title,
  children,
  className,
}: {
  tone: AlertTone;
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  const style = tones[tone];

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cx(
        "flex items-start gap-3 rounded-md border bg-raised px-4 py-3 text-sm text-fg",
        style.border,
        className,
      )}
    >
      <Icon name={style.icon} className={cx("mt-0.5 size-5 shrink-0", style.accent)} />
      <div className="grid gap-1">
        <span className="sr-only">{style.spoken}: </span>
        {title ? <p className={cx("font-semibold", style.accent)}>{title}</p> : null}
        {children}
      </div>
    </div>
  );
}
