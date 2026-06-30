"use client";

import type { RetrievalCitation } from "@/lib/knowledge/types";
import { BookOpen } from "lucide-react";

export function MessageCitations({
  citations,
}: {
  citations: RetrievalCitation[];
}) {
  if (!citations.length) return null;

  return (
    <div className="mt-3 rounded-md border border-border/60 bg-muted/20 p-3">
      <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <BookOpen className="h-3.5 w-3.5" />
        Sources ({citations.length})
      </p>
      <ul className="space-y-1.5">
        {citations.map((c, i) => (
          <li key={c.chunkId} className="text-xs text-muted-foreground">
            <span className="font-medium text-foreground">[{i + 1}]</span>{" "}
            {c.documentName} · chunk {c.chunkIndex + 1}
            <p className="mt-0.5 line-clamp-2 italic">{c.excerpt}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function RetrievalContextBanner({
  citations,
  chunkCount,
}: {
  citations: RetrievalCitation[];
  chunkCount: number;
}) {
  if (chunkCount === 0) return null;

  return (
    <div
      className="border-b border-border/60 bg-muted/30 px-4 py-2 text-xs text-muted-foreground"
      role="status"
      aria-live="polite"
    >
      Retrieved {chunkCount} chunk{chunkCount === 1 ? "" : "s"} from{" "}
      {new Set(citations.map((c) => c.documentId)).size} document
      {new Set(citations.map((c) => c.documentId)).size === 1 ? "" : "s"}
    </div>
  );
}
