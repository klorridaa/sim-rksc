export function chunkBatches(total: number, size: number): number[] {
  if (size <= 0) throw new Error("size harus > 0");
  const out: number[] = [];
  let remaining = total;
  while (remaining > 0) {
    const take = Math.min(size, remaining);
    out.push(take);
    remaining -= take;
  }
  return out;
}

export function chunkArray<T>(items: T[], size: number): T[][] {
  if (size <= 0) throw new Error("size harus > 0");
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}
