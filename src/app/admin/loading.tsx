export default function Loading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Memuat dashboard admin">
      <div>
        <div className="h-3 w-20 animate-pulse rounded bg-[#E8E8EC]" />
        <div className="mt-3 h-8 w-52 animate-pulse rounded bg-[#E8E8EC]" />
        <div className="mt-2 h-4 w-72 max-w-full animate-pulse rounded bg-[#ECECF0]" />
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="h-36 animate-pulse rounded-[12px] border border-[#E8E8EC] bg-white md:col-span-2 md:row-span-2 md:h-auto" />
        <div className="h-28 animate-pulse rounded-[12px] border border-[#E8E8EC] bg-white" />
        <div className="h-28 animate-pulse rounded-[12px] border border-[#E8E8EC] bg-white" />
      </div>

      <div className="h-28 animate-pulse rounded-[12px] border border-[#E8E8EC] bg-white" />
      <div className="h-[320px] animate-pulse rounded-[12px] border border-[#E8E8EC] bg-white" />
    </div>
  );
}
