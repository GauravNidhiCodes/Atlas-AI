import { nanoid } from "nanoid";
import { generateEmbedding } from "@/lib/knowledge/embeddings";
import { extractMemoriesFromTurn } from "@/lib/memory/extractor";
import {
  MEMORY_SIMILARITY_DEDUP_THRESHOLD,
  MEMORY_SIMILARITY_MERGE_THRESHOLD,
} from "@/lib/memory/constants";
import type { ExtractedMemoryFact } from "@/lib/memory/types";
import { logger } from "@/lib/logging/logger";
import { logActivity, ActivityActions } from "@/lib/logging/activity";
import { memoryRepository } from "@/repositories/memory.repository";

function pickMergedContent(existing: string, incoming: string): string {
  if (incoming.length > existing.length + 10) return incoming;
  if (existing.length > incoming.length + 10) return existing;
  if (existing.toLowerCase().includes(incoming.toLowerCase().slice(0, 20))) {
    return existing;
  }
  return incoming;
}

async function storeFact(
  agentId: string,
  userId: string,
  conversationId: string | undefined,
  fact: ExtractedMemoryFact,
  source: "MANUAL" | "CONVERSATION" | "TOOL" | "SYSTEM"
): Promise<void> {
  const embedding = await generateEmbedding(fact.content);

  const similar = await memoryRepository.findSimilarByEmbedding(
    agentId,
    userId,
    embedding,
    MEMORY_SIMILARITY_MERGE_THRESHOLD
  );

  if (similar) {
    if (similar.similarity >= MEMORY_SIMILARITY_DEDUP_THRESHOLD) {
      return;
    }

    const mergedContent = pickMergedContent(similar.content, fact.content);
    const mergedImportance = Math.max(fact.importance, 0.5);
    const mergedEmbedding = await generateEmbedding(mergedContent);

    await memoryRepository.updateEmbedding(
      similar.id,
      agentId,
      userId,
      mergedContent,
      mergedEmbedding,
      { category: fact.category, importance: mergedImportance }
    );

    await logActivity({
      userId,
      agentId,
      action: ActivityActions.MEMORY_UPDATED,
      resource: "memory",
      resourceId: similar.id,
      metadata: { merged: true, source },
    });
    return;
  }

  const id = nanoid();
  await memoryRepository.insertWithEmbedding({
    id,
    agentId,
    userId,
    conversationId,
    category: fact.category,
    source,
    content: fact.content,
    importance: fact.importance,
    isPinned: false,
    embedding,
  });

  await logActivity({
    userId,
    agentId,
    action: ActivityActions.MEMORY_STORED,
    resource: "memory",
    resourceId: id,
    metadata: { source, category: fact.category },
  });
}

export const memoryExtractionService = {
  async processTurn(params: {
    agentId: string;
    userId: string;
    conversationId: string;
    userMessage: string;
    assistantMessage: string;
    agentModel: string;
  }): Promise<void> {
    const { agentId, userId, conversationId, userMessage, assistantMessage, agentModel } =
      params;

    if (!userMessage.trim() || !assistantMessage.trim()) return;

    try {
      const facts = await extractMemoriesFromTurn(
        userMessage,
        assistantMessage,
        agentModel
      );

      for (const fact of facts) {
        await storeFact(agentId, userId, conversationId, fact, "CONVERSATION");
      }
    } catch (error) {
      logger.warn("Memory extraction pipeline failed", { error, agentId });
    }
  },

  async storeManualFact(
    agentId: string,
    userId: string,
    fact: ExtractedMemoryFact
  ): Promise<void> {
    await storeFact(agentId, userId, undefined, fact, "MANUAL");
  },
};
