import * as React from "react";

import { formatRupiah } from "@/lib/format";

export function CurrencyText({ value }: { value: number }) {
  return <span className="cipher-num">{formatRupiah(value)}</span>;
}
