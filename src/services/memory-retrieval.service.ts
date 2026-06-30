import { generateEmbedding } from "@/lib/knowledge/embeddings";
import { buildMemoryContextBlock } from "@/lib/memory/context";
import {
  MEMORY_PINNED_LIMIT,
  MEMORY_RETRIEVAL_TOP_K,
} from "@/lib/memory/constants";
import type {
  MemoryContextItem,
  MemoryRetrievalResult,
} from "@/lib/memory/types";
import { memoryRepository } from "@/repositories/memory.repository";

function toContextItem(
  memory: {
    id: string;
    content: string;
    category: MemoryContextItem["category"];
    importance: number;
    isPinned: boolean;
  },
  score: number
): MemoryContextItem {
  return {
    id: memory.id,
    content: memory.content,
    category: memory.category,
    importance: memory.importance,
    isPinned: memory.isPinned,
    score,
  };
}

export const memoryRetrievalService = {
  async retrieve(
    agentId: string,
    userId: string,
    query: string
  ): Promise<MemoryRetrievalResult | null> {
    const trimmed = query.trim();
    const pinned = await memoryRepository.findPinned(
      agentId,
      userId,
      MEMORY_PINNED_LIMIT
    );

    let semantic: MemoryContextItem[] = [];

    if (trimmed) {
      const queryEmbedding = await generateEmbedding(trimmed);
      const results = await memoryRepository.hybridSearch(
        agentId,
        userId,
        queryEmbedding,
        trimmed,
        MEMORY_RETRIEVAL_TOP_K
      );

      semantic = results.map((r) =>
        toContextItem(r, r.combinedScore)
      );
    }

    const seen = new Set<string>();
    const merged: MemoryContextItem[] = [];

    for (const p of pinned) {
      if (seen.has(p.id)) continue;
      seen.add(p.id);
      merged.push(toContextItem(p, 1));
    }

    for (const s of semantic) {
      if (seen.has(s.id)) continue;
      seen.add(s.id);
      merged.push(s);
    }

    if (merged.length === 0) return null;

    await memoryRepository.recordAccess(merged.map((m) => m.id));

    return {
      memories: merged,
      contextBlock: buildMemoryContextBlock(merged),
    };
  },
};
