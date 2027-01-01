export default function Loading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Memuat">
      <div className="h-7 w-48 animate-pulse rounded-none bg-border" />
      <div className="h-4 w-72 max-w-full animate-pulse rounded-none bg-muted" />
      <div className="h-32 animate-pulse rounded-none border border-border bg-white" />
      <div className="h-48 animate-pulse rounded-none border border-border bg-white" />
    </div>
  );
}
