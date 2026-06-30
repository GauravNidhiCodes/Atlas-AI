import { NotFoundError } from "@/lib/errors";
import { logActivity, ActivityActions } from "@/lib/logging/activity";
import { getPaginationMeta } from "@/lib/api/validation";
import { generateEmbedding } from "@/lib/knowledge/embeddings";
import { MEMORY_CATEGORIES } from "@/lib/memory/constants";
import type { MemoryCategory } from "@/lib/memory/constants";
import type { MemoryStats } from "@/lib/memory/types";
import { agentRepository } from "@/repositories/agent.repository";
import { memoryRepository } from "@/repositories/memory.repository";
import type {
  CreateMemoryInput,
  UpdateMemoryInput,
  ListMemoriesInput,
} from "@/validators/memory.validator";
import { nanoid } from "nanoid";

async function requireAgent(agentId: string, userId: string) {
  const agent = await agentRepository.findById(agentId, userId);
  if (!agent) throw new NotFoundError("Agent");
  return agent;
}

function buildStats(
  total: number,
  pinned: number,
  categories: Array<{ category: MemoryCategory; _count: { category: number } }>
): MemoryStats {
  const byCategory = Object.fromEntries(
    MEMORY_CATEGORIES.map((c) => [c, 0])
  ) as Record<MemoryCategory, number>;

  for (const row of categories) {
    byCategory[row.category] = row._count.category;
  }

  return { total, pinned, byCategory };
}

export const memoryService = {
  async list(agentId: string, userId: string, input: ListMemoriesInput) {
    await requireAgent(agentId, userId);
    const [memories, total] = await memoryRepository.list(agentId, userId, input);
    const { total: totalCount, pinned, categories } =
      await memoryRepository.getStats(agentId, userId);

    return {
      memories,
      stats: buildStats(totalCount, pinned, categories as Array<{
        category: MemoryCategory;
        _count: { category: number };
      }>),
      pagination: getPaginationMeta(total, input.page, input.limit),
    };
  },

  async create(agentId: string, userId: string, input: CreateMemoryInput) {
    await requireAgent(agentId, userId);

    const id = nanoid();
    const embedding = await generateEmbedding(input.content);

    await memoryRepository.insertWithEmbedding({
      id,
      agentId,
      userId,
      conversationId: input.conversationId,
      category: input.category,
      source: input.source,
      content: input.content,
      importance: input.importance ?? 0.5,
      isPinned: input.isPinned ?? false,
      embedding,
    });

    await logActivity({
      userId,
      agentId,
      action: ActivityActions.MEMORY_STORED,
      resource: "memory",
      resourceId: id,
    });

    const memory = await memoryRepository.findById(id, agentId, userId);
    if (!memory) throw new NotFoundError("Memory");
    return memory;
  },

  async update(
    agentId: string,
    userId: string,
    memoryId: string,
    input: UpdateMemoryInput
  ) {
    await requireAgent(agentId, userId);
    const existing = await memoryRepository.findById(memoryId, agentId, userId);
    if (!existing) throw new NotFoundError("Memory");

    const contentChanged =
      input.content !== undefined && input.content !== existing.content;

    if (contentChanged) {
      const embedding = await generateEmbedding(input.content!);
      await memoryRepository.updateEmbedding(
        memoryId,
        agentId,
        userId,
        input.content!,
        embedding,
        {
          ...(input.category !== undefined ? { category: input.category } : {}),
          ...(input.importance !== undefined ? { importance: input.importance } : {}),
          ...(input.isPinned !== undefined ? { isPinned: input.isPinned } : {}),
        }
      );
    } else {
      await memoryRepository.update(memoryId, agentId, userId, {
        ...(input.category !== undefined ? { category: input.category } : {}),
        ...(input.importance !== undefined ? { importance: input.importance } : {}),
        ...(input.isPinned !== undefined ? { isPinned: input.isPinned } : {}),
      });
    }

    const action = input.isPinned
      ? ActivityActions.MEMORY_PINNED
      : ActivityActions.MEMORY_UPDATED;

    await logActivity({
      userId,
      agentId,
      action,
      resource: "memory",
      resourceId: memoryId,
    });

    const updated = await memoryRepository.findById(memoryId, agentId, userId);
    return updated;
  },

  async delete(agentId: string, userId: string, memoryId: string) {
    await requireAgent(agentId, userId);
    const result = await memoryRepository.delete(memoryId, agentId, userId);
    if (result.count === 0) throw new NotFoundError("Memory");

    await logActivity({
      userId,
      agentId,
      action: ActivityActions.MEMORY_DELETED,
      resource: "memory",
      resourceId: memoryId,
    });
  },

  async reindex(agentId: string, userId: string) {
    await requireAgent(agentId, userId);
    const rows = await memoryRepository.findWithoutEmbedding(agentId, userId);

    for (const row of rows) {
      const embedding = await generateEmbedding(row.content);
      await memoryRepository.updateEmbedding(
        row.id,
        agentId,
        userId,
        row.content,
        embedding
      );
    }

    return { reindexed: rows.length };
  },
};
