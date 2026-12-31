"use client";

import * as React from "react";
import Image from "next/image";

export function QrisPreview({ amount, dataUrl }: { amount: number; dataUrl?: string }) {
  return (
    <div className="flex items-center justify-center rounded-xl border bg-white p-4">
      <div className="grid gap-2">
        <div className="text-xs font-semibold text-[#0F1432]/80">Preview QRIS</div>
        <div
          aria-label={dataUrl ? "QRIS dinamis" : "QRIS belum tersedia"}
          className="flex items-center justify-center rounded-lg bg-[#0F1432] text-white"
          style={{ width: 180, height: 180 }}
        >
          {dataUrl ? (
            <Image src={dataUrl} alt="QRIS dinamis" width={180} height={180} unoptimized />
          ) : (
            <div className="text-center">
              <div className="text-sm font-bold">QRIS</div>
              <div className="mt-2 text-[10px] text-white/80 cipher-num">{amount.toLocaleString("id-ID")} IDR</div>
              <div className="mt-1 text-[10px] text-white/70">Belum tersedia</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
