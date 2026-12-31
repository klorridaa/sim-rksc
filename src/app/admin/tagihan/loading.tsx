export default function Loading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Memuat">
      <div className="h-7 w-48 animate-pulse rounded bg-[#E8E8EC]" />
      <div className="h-4 w-72 max-w-full animate-pulse rounded bg-[#ECECF0]" />
      <div className="h-32 animate-pulse rounded-[12px] border border-[#E8E8EC] bg-white" />
      <div className="h-48 animate-pulse rounded-[12px] border border-[#E8E8EC] bg-white" />
    </div>
  );
}
