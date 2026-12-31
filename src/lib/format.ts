export function formatRupiah(n: number) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR" }).format(n);
}

export function safeUpper(s: string) {
  return (s ?? "").toUpperCase();
}
