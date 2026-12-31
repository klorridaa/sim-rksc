"use client";

import * as React from "react";
import Image from "next/image";

export function QrisPreview({ amount, dataUrl }: { amount: number; dataUrl?: string }) {
  return (
    <div className="flex items-center justify-center rounded-[12px] border border-[#E8E8EC] bg-white p-4">
      <div className="grid gap-2 text-center">
        <div className="text-xs font-semibold text-[#6B6B6B]">Preview QRIS</div>
        <div
          aria-label={dataUrl ? "QRIS dinamis" : "QRIS belum tersedia"}
          className="flex min-h-[180px] w-full max-w-[220px] items-center justify-center rounded-[6px] border border-[#E8E8EC] bg-[#FAFAFA] p-3"
        >
          {dataUrl ? (
            <Image src={dataUrl} alt="QRIS dinamis" width={200} height={200} unoptimized className="h-auto w-full" />
          ) : (
            <div className="text-center">
              <div className="text-sm font-semibold text-[#0F1432]">QRIS</div>
              <div className="mt-2 text-[11px] text-[#6B6B6B] cipher-num">{amount.toLocaleString("id-ID")} IDR</div>
              <div className="mt-1 text-[11px] text-[#9C9C9C]">Belum tersedia</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
