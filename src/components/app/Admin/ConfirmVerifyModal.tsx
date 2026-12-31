"use client";

import * as React from "react";

import { ConfirmModal } from "@/components/app/ConfirmModal";

export function ConfirmVerifyModal({
  open,
  title,
  description,
  confirmLabel,
  onOpenChange,
  onConfirm,
  confirmVariant,
}: {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel: string;
  onOpenChange: (v: boolean) => void;
  onConfirm: () => void | Promise<void>;
  confirmVariant?: "default" | "destructive" | "secondary" | "outline";
}) {
  return (
    <ConfirmModal
      open={open}
      title={title}
      description={description}
      confirmLabel={confirmLabel}
      confirmVariant={confirmVariant ?? "default"}
      cancelLabel="Batal"
      onOpenChange={onOpenChange}
      onConfirm={onConfirm}
    />
  );
}
