"use client";

import * as React from "react";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export function PasswordInput({
  id,
  label = "Password",
  value,
  onChange,
  error,
  autoComplete = "current-password",
}: {
  id: string;
  label?: string;
  value: string;
  onChange: (v: string) => void;
  error?: string | null;
  autoComplete?: string;
}) {
  const [show, setShow] = React.useState(false);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-xs font-semibold text-[#0F1432]">
          {label}
        </label>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 rounded-[6px] px-2 text-xs font-semibold text-[#6B6B6B] hover:bg-[#FAFAFA] hover:text-[#0F1432]"
          onClick={() => setShow((s) => !s)}
        >
          {show ? "Sembunyikan" : "Tampilkan"}
        </Button>
      </div>

      <Input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="••••••••"
        type={show ? "text" : "password"}
        className="h-11 rounded-[6px] border-[#E8E8EC] focus-visible:ring-[3px] focus-visible:ring-[#FFAA01]/20"
        autoComplete={autoComplete}
      />
      {error ? <div className="text-xs font-semibold text-[#FF0020]">{error}</div> : null}
    </div>
  );
}
