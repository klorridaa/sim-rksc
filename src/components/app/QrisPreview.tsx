"use client";

import * as React from "react";
import Image from "next/image";

export function QrisPreview({ amount, dataUrl }: { amount: number; dataUrl?: string }) {
  return (
    <div className="flex items-center justify-center rounded-[8px] border border-slate-200/80 bg-white p-4">
      <div className="grid gap-2">
        <div className="text-xs font-semibold text-[#6B6B6B]/80">Preview QRIS</div>
        <div
          aria-label={dataUrl ? "QRIS dinamis" : "QRIS belum tersedia"}
          className="flex aspect-[4/3] w-full max-w-[200px] items-center justify-center rounded-[6px] border border-slate-200/50 bg-white/80 text-white"
        >
          {dataUrl ? (
            <Image src={dataUrl} alt="QRIS dinamis" width={200} height={150} unoptimized />
          ) : (
            <div className="text-center pt-4">
              <div className="text-sm font-medium text-[#6B6B6B]">QRIS</div>
              <div className="mt-2 text-[10px] text-white/60 cipher-num">{amount.toLocaleString("id-ID")} IDR</div>
              <div className="mt-1 text-[10px] text-white/50">Belum tersedia</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
