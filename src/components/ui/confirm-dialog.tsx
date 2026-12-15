"use client";

import type { ReactNode } from "react";
import { Button } from "./button";
import { Dialog } from "./dialog";

// For any action that is hard to undo. In the `danger` tone the safe choice (Cancel) gets focus
// first, so pressing Enter by reflex cannot destroy anything.
export function ConfirmDialog({
  open,
  onCancel,
  onConfirm,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  tone = "default",
  pending = false,
  children,
}: {
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "default" | "danger";
  /** True while the confirmed action is running: both buttons wait and the dialog stays open. */
  pending?: boolean;
  children?: ReactNode;
}) {
  const danger = tone === "danger";
  return (
    <Dialog
      open={open}
      onClose={onCancel}
      title={title}
      description={description}
      dismissible={!pending}
      size="sm"
      footer={
        <>
          <Button
            variant="secondary"
            onClick={onCancel}
            disabled={pending}
            {...(danger ? { "data-autofocus": true } : {})}
          >
            {cancelLabel}
          </Button>
          <Button
            variant={danger ? "danger" : "primary"}
            onClick={onConfirm}
            loading={pending}
            loadingLabel="Working..."
            {...(danger ? {} : { "data-autofocus": true })}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      {children}
    </Dialog>
  );
}
