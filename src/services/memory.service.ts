import { NotFoundError } from "@/lib/errors";
import { logActivity, ActivityActions } from "@/lib/logging/activity";
import { getPaginationMeta } from "@/lib/api/validation";
import { agentRepository } from "@/repositories/agent.repository";
import { memoryRepository } from "@/repositories/memory.repository";
import type {
  CreateMemoryInput,
  UpdateMemoryInput,
  ListMemoriesInput,
} from "@/validators/memory.validator";

async function requireAgent(agentId: string, userId: string) {
  const agent = await agentRepository.findById(agentId, userId);
  if (!agent) throw new NotFoundError("Agent");
  return agent;
}

function serializeTags(tags?: string[]): string {
  return JSON.stringify(tags ?? []);
}

function deserializeMemory<T extends { tags: string }>(memory: T) {
  return {
    ...memory,
    tags: JSON.parse(memory.tags) as string[],
  };
}

export const memoryService = {
  async list(agentId: string, userId: string, input: ListMemoriesInput) {
    await requireAgent(agentId, userId);
    const [memories, total] = await memoryRepository.list(agentId, userId, input);
    const [totalCount, pinned, longTerm, knowledge] =
      await memoryRepository.getStats(agentId, userId);

    return {
      memories: memories.map(deserializeMemory),
      stats: { total: totalCount, pinned, longTerm, knowledge },
      pagination: getPaginationMeta(total, input.page, input.limit),
    };
  },

  async create(agentId: string, userId: string, input: CreateMemoryInput) {
    await requireAgent(agentId, userId);

    const memory = await memoryRepository.create({
      content: input.content,
      type: input.type,
      source: input.source,
      importance: input.importance ?? 0.5,
      isPinned: input.isPinned ?? false,
      tags: serializeTags(input.tags),
      agent: { connect: { id: agentId } },
      user: { connect: { id: userId } },
      ...(input.conversationId
        ? { conversation: { connect: { id: input.conversationId } } }
        : {}),
    });

    await logActivity({
      userId,
      agentId,
      action: ActivityActions.MEMORY_STORED,
      resource: "memory",
      resourceId: memory.id,
    });

    return deserializeMemory(memory);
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

    await memoryRepository.update(memoryId, agentId, userId, {
      ...(input.content !== undefined ? { content: input.content } : {}),
      ...(input.type !== undefined ? { type: input.type } : {}),
      ...(input.importance !== undefined ? { importance: input.importance } : {}),
      ...(input.isPinned !== undefined ? { isPinned: input.isPinned } : {}),
      ...(input.tags !== undefined ? { tags: serializeTags(input.tags) } : {}),
    });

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
    return updated ? deserializeMemory(updated) : null;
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
};
