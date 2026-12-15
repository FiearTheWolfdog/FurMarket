"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { cx } from "@/lib/cx";
import { IconButton } from "./button";

const widths = { sm: "max-w-sm", md: "max-w-md", lg: "max-w-2xl" } as const;

export interface DialogProps {
  open: boolean;
  /**
   * Called when the person closes the dialog (Escape, the close button, or a click outside). The
   * parent must then set `open` to false. It is not called when `open` itself becomes false.
   */
  onClose: () => void;
  title: string;
  description?: string;
  children?: ReactNode;
  footer?: ReactNode;
  /** When false, Escape, the close button, and clicking outside do nothing: a step to finish. */
  dismissible?: boolean;
  size?: keyof typeof widths;
}

// A modal dialog on the platform's own <dialog>: the browser traps focus, makes the rest of the
// page inert, closes on Escape, and returns focus to the control that opened it. Mark the control
// that should get focus first with `data-autofocus`; otherwise the browser picks the first one.
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  dismissible = true,
  size = "md",
}: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressStartedOnBackdrop = useRef(false);
  const closingFromProp = useRef(false);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    } else if (!open && dialog.open) {
      closingFromProp.current = true;
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onClose={() => {
        if (closingFromProp.current) {
          closingFromProp.current = false;
          return;
        }
        onClose();
      }}
      onCancel={(event) => {
        if (!dismissible) event.preventDefault();
      }}
      // A click on the dimmed area has the dialog itself as its target, because the content fills
      // the dialog box. Requiring the press to start there too keeps a text selection that ends
      // outside from closing the dialog.
      onPointerDown={(event) => {
        pressStartedOnBackdrop.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (dismissible && pressStartedOnBackdrop.current && event.target === event.currentTarget) {
          event.currentTarget.close();
        }
      }}
      className={cx(
        "m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto rounded-xl border border-border bg-overlay p-0 text-fg shadow-overlay backdrop:bg-black/60",
        widths[size],
      )}
    >
      <div className="grid gap-4 p-6">
        <div className="flex items-start justify-between gap-4">
          <h2 id={titleId} className="text-xl font-bold text-fg-strong">
            {title}
          </h2>
          {dismissible ? (
            <IconButton
              icon="x"
              label="Close dialog"
              onClick={() => dialogRef.current?.close()}
              className="-mt-2 -mr-2"
            />
          ) : null}
        </div>
        {description ? (
          <p id={descriptionId} className="text-muted">
            {description}
          </p>
        ) : null}
        {children}
        {footer ? <div className="flex flex-wrap justify-end gap-3">{footer}</div> : null}
      </div>
    </dialog>
  );
}
