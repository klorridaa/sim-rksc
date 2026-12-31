export default function Loading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Memuat">
      <div className="h-8 w-44 animate-pulse rounded bg-[#E8E8EC]" />
      <div className="h-4 w-64 max-w-full animate-pulse rounded bg-[#ECECF0]" />
      <div className="h-36 animate-pulse rounded-[12px] border border-[#E8E8EC] bg-white" />
      <div className="h-28 animate-pulse rounded-[12px] border border-[#E8E8EC] bg-white" />
    </div>
  );
}
