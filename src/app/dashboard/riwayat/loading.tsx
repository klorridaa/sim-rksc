export default function Loading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Memuat">
      <div className="h-8 w-44 animate-pulse rounded-none bg-border" />
      <div className="h-4 w-64 max-w-full animate-pulse rounded-none bg-muted" />
      <div className="h-36 animate-pulse rounded-none border border-border bg-white" />
      <div className="h-28 animate-pulse rounded-none border border-border bg-white" />
    </div>
  );
}
