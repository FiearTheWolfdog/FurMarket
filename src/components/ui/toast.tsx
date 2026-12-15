"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { cx } from "@/lib/cx";
import { IconButton } from "./button";
import { Icon, type IconName } from "./icon";

export type ToastTone = "success" | "error" | "info";

export interface ToastOptions {
  tone?: ToastTone;
  title: string;
  description?: string;
  /** Milliseconds before it goes away. `null` keeps it until it is dismissed. */
  duration?: number | null;
}

interface ToastEntry extends Required<Pick<ToastOptions, "tone" | "title">> {
  id: number;
  description: string | undefined;
  duration: number | null;
}

interface ToastApi {
  toast: (options: ToastOptions) => number;
  dismiss: (id: number) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error("useToast must be used inside <ToastProvider>.");
  return api;
}

const tones: Record<ToastTone, { icon: IconName; border: string; accent: string }> = {
  success: { icon: "check-circle", border: "border-success", accent: "text-success" },
  error: { icon: "alert-circle", border: "border-danger", accent: "text-danger" },
  info: { icon: "info", border: "border-info", accent: "text-info" },
};

const defaultDuration: Record<ToastTone, number> = { success: 6000, info: 6000, error: 12000 };
const visibleLimit = 3;

function ToastItem({
  entry,
  paused,
  onDismiss,
}: {
  entry: ToastEntry;
  paused: boolean;
  onDismiss: (id: number) => void;
}) {
  const style = tones[entry.tone];

  // A toast never disappears while someone is hovering over it or has focus inside it.
  useEffect(() => {
    if (entry.duration === null || paused) return;
    const timer = window.setTimeout(() => onDismiss(entry.id), entry.duration);
    return () => window.clearTimeout(timer);
  }, [entry.duration, entry.id, onDismiss, paused]);

  return (
    <div
      className={cx(
        "pointer-events-auto flex items-start gap-3 rounded-lg border bg-overlay p-4 text-fg shadow-overlay",
        style.border,
      )}
    >
      <Icon name={style.icon} className={cx("mt-0.5 size-5 shrink-0", style.accent)} />
      <div className="grid flex-1 gap-1">
        <p className="font-semibold text-fg-strong">{entry.title}</p>
        {entry.description ? <p className="text-sm text-muted">{entry.description}</p> : null}
      </div>
      <IconButton
        icon="x"
        label={`Dismiss: ${entry.title}`}
        onClick={() => onDismiss(entry.id)}
        className="-mt-2 -mr-2"
      />
    </div>
  );
}

// Short messages about something that just happened, such as "Saved". Important or required
// information must also appear on the page, because a toast goes away. Errors are announced
// assertively and success and info politely; both regions exist before any toast is added,
// because screen readers only announce changes to a region that was already there.
export function ToastProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<ToastEntry[]>([]);
  const [paused, setPaused] = useState(false);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => {
    setEntries((current) => current.filter((entry) => entry.id !== id));
  }, []);

  const toast = useCallback((options: ToastOptions) => {
    const id = nextId.current++;
    const tone = options.tone ?? "success";
    const entry: ToastEntry = {
      id,
      tone,
      title: options.title,
      description: options.description,
      duration: options.duration === undefined ? defaultDuration[tone] : options.duration,
    };
    setEntries((current) => [...current, entry].slice(-visibleLimit));
    return id;
  }, []);

  const api = useMemo(() => ({ toast, dismiss }), [toast, dismiss]);
  const polite = entries.filter((entry) => entry.tone !== "error");
  const assertive = entries.filter((entry) => entry.tone === "error");

  return (
    <ToastContext.Provider value={api}>
      {children}
      <section
        aria-label="Notifications"
        onPointerEnter={() => setPaused(true)}
        onPointerLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
        className="pointer-events-none fixed inset-x-4 bottom-4 z-50 grid gap-3 sm:left-auto sm:w-96"
      >
        <div role="status" aria-live="polite" className="grid gap-3">
          {polite.map((entry) => (
            <ToastItem key={entry.id} entry={entry} paused={paused} onDismiss={dismiss} />
          ))}
        </div>
        <div role="alert" className="grid gap-3">
          {assertive.map((entry) => (
            <ToastItem key={entry.id} entry={entry} paused={paused} onDismiss={dismiss} />
          ))}
        </div>
      </section>
    </ToastContext.Provider>
  );
}
