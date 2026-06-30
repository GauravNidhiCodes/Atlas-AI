import { Skeleton } from "@/components/ui/skeleton";

export function MessageListSkeleton() {
  return (
    <div className="space-y-6 px-1" aria-busy="true" aria-label="Loading messages">
      {Array.from({ length: 5 }).map((_, i) => (
        <div
          key={i}
          className={`flex animate-pulse gap-3 ${i % 2 === 0 ? "" : "flex-row-reverse"}`}
        >
          <Skeleton className="h-8 w-8 shrink-0 rounded-md" />
          <div className="space-y-2 flex-1 max-w-[70%]">
            <Skeleton className={`h-4 ${i % 2 === 0 ? "w-3/4" : "w-1/2 ml-auto"}`} />
            <Skeleton className={`h-4 ${i % 2 === 0 ? "w-full" : "w-2/3 ml-auto"}`} />
            {i % 2 === 1 && <Skeleton className="h-4 w-5/6 ml-auto" />}
          </div>
        </div>
      ))}
    </div>
  );
}
