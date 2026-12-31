"use client";

import * as React from "react";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export function PinInput({
  id,
  value,
  onChange,
  error,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  error?: string | null;
}) {
  const [show, setShow] = React.useState(false);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-xs font-semibold text-[#0F1432]">
          PIN
        </label>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 px-2 text-xs font-semibold text-[#0F1432] hover:bg-[#FFAA01]/15"
          onClick={() => setShow((s) => !s)}
        >
          {show ? "Sembunyikan" : "Tampilkan"}
        </Button>
      </div>

      <div className="flex items-center gap-2">
        <Input
          id={id}
          value={value}
          onChange={(e) => {
            const next = e.target.value.replace(/\D/g, "");
            onChange(next);
          }}
          inputMode="numeric"
          placeholder="••••"
          type={show ? "text" : "password"}
          className="h-11"
          autoComplete="off"
        />
      </div>
      {error ? <div className="text-xs font-semibold text-[#FF0020]">{error}</div> : null}
    </div>
  );
}
