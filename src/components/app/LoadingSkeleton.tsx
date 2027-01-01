
import { Skeleton } from "@/components/ui/skeleton";

export function LoadingSkeleton({ lines = 6 }: { lines?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton key={i} className="h-4 w-full rounded-none bg-muted" />
      ))}
    </div>
  );
}
