import { prisma } from "@/lib/db/prisma";
import type { Prisma } from "@prisma/client";
import type { ListMemoriesInput } from "@/validators/memory.validator";

function buildWhere(
  agentId: string,
  userId: string,
  input: ListMemoriesInput
): Prisma.MemoryWhereInput {
  const where: Prisma.MemoryWhereInput = { agentId, userId };

  if (input.type) where.type = input.type;
  if (input.pinned !== undefined) where.isPinned = input.pinned;
  if (input.search) {
    where.content = { contains: input.search };
  }

  return where;
}

export const memoryRepository = {
  findById(id: string, agentId: string, userId: string) {
    return prisma.memory.findFirst({ where: { id, agentId, userId } });
  },

  list(agentId: string, userId: string, input: ListMemoriesInput) {
    const where = buildWhere(agentId, userId, input);
    const skip = (input.page - 1) * input.limit;

    return prisma.$transaction([
      prisma.memory.findMany({
        where,
        orderBy: [{ isPinned: "desc" }, { importance: "desc" }, { createdAt: "desc" }],
        skip,
        take: input.limit,
      }),
      prisma.memory.count({ where }),
    ]);
  },

  getStats(agentId: string, userId: string) {
    return prisma.$transaction([
      prisma.memory.count({ where: { agentId, userId } }),
      prisma.memory.count({ where: { agentId, userId, isPinned: true } }),
      prisma.memory.count({ where: { agentId, userId, type: "LONG_TERM" } }),
      prisma.memory.count({ where: { agentId, userId, type: "KNOWLEDGE" } }),
    ]);
  },

  create(data: Prisma.MemoryCreateInput) {
    return prisma.memory.create({ data });
  },

  update(id: string, agentId: string, userId: string, data: Prisma.MemoryUpdateInput) {
    return prisma.memory.updateMany({
      where: { id, agentId, userId },
      data,
    });
  },

  delete(id: string, agentId: string, userId: string) {
    return prisma.memory.deleteMany({ where: { id, agentId, userId } });
  },
};
