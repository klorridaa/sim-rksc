"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type Props = {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel: string;
  confirmVariant?: "default" | "destructive" | "secondary" | "outline";
  cancelLabel?: string;
  busy?: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void | Promise<void>;
};

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel,
  confirmVariant = "default",
  cancelLabel = "Batal",
  busy: busyProp,
  onOpenChange,
  onConfirm,
}: Props) {
  const [innerBusy, setInnerBusy] = React.useState(false);
  const busy = busyProp ?? innerBusy;

  async function handleConfirm() {
    if (busy) return;
    try {
      setInnerBusy(true);
      await onConfirm();
      onOpenChange(false);
    } catch {
      // caller handles error message; keep modal open
    } finally {
      setInnerBusy(false);
    }
  }

  function handleOpenChange(next: boolean) {
    if (busy) return;
    onOpenChange(next);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-[420px]" showCloseButton={!busy}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => handleOpenChange(false)} disabled={busy}>
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={confirmVariant}
            onClick={handleConfirm}
            disabled={busy}
            className={confirmVariant === "destructive" ? "bg-destructive text-primary-foreground hover:bg-destructive/90" : ""}
          >
            {busy ? "Mohon tunggu…" : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
