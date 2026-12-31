"use client";

import * as React from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function LabeledInput({
  id,
  label,
  hint,
  error,
  ...props
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string | null;
} & React.ComponentProps<typeof Input>) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="text-xs font-semibold text-[#0F1432]">
        {label}
      </Label>
      <Input
        id={id}
        {...props}
        className={["h-11", props.className].filter(Boolean).join(" ")}
      />
      {hint ? <div className="text-xs text-[#6B6B7F]">{hint}</div> : null}
      {error ? <div className="text-xs font-semibold text-[#FF0020]">{error}</div> : null}
    </div>
  );
}
