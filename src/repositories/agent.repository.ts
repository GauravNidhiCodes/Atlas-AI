import { prisma } from "@/lib/db/prisma";
import type { Prisma } from "@prisma/client";
import type { ListAgentsInput } from "@/validators/agent.validator";

function buildWhere(userId: string, input: ListAgentsInput): Prisma.AgentWhereInput {
  const where: Prisma.AgentWhereInput = {
    userId,
    deletedAt: null,
  };

  if (input.status === "active") {
    where.archivedAt = null;
  } else if (input.status === "archived") {
    where.archivedAt = { not: null };
  }

  if (input.search) {
    where.OR = [
      { name: { contains: input.search } },
      { description: { contains: input.search } },
    ];
  }

  return where;
}

export const agentRepository = {
  findById(id: string, userId: string) {
    return prisma.agent.findFirst({
      where: { id, userId, deletedAt: null },
      include: {
        _count: {
          select: { conversations: true, memories: true, toolExecutions: true },
        },
      },
    });
  },

  list(userId: string, input: ListAgentsInput) {
    const where = buildWhere(userId, input);
    const skip = (input.page - 1) * input.limit;

    return prisma.$transaction([
      prisma.agent.findMany({
        where,
        orderBy: { [input.sort]: input.order },
        skip,
        take: input.limit,
        include: {
          _count: { select: { conversations: true, memories: true } },
        },
      }),
      prisma.agent.count({ where }),
    ]);
  },

  create(data: Prisma.AgentCreateInput) {
    return prisma.agent.create({ data });
  },

  update(id: string, userId: string, data: Prisma.AgentUpdateInput) {
    return prisma.agent.updateMany({
      where: { id, userId, deletedAt: null },
      data,
    });
  },

  softDelete(id: string, userId: string) {
    return prisma.agent.updateMany({
      where: { id, userId, deletedAt: null },
      data: { deletedAt: new Date(), isActive: false },
    });
  },

  archive(id: string, userId: string) {
    return prisma.agent.updateMany({
      where: { id, userId, deletedAt: null },
      data: { archivedAt: new Date(), isActive: false },
    });
  },

  unarchive(id: string, userId: string) {
    return prisma.agent.updateMany({
      where: { id, userId, deletedAt: null },
      data: { archivedAt: null, isActive: true },
    });
  },

  listSidebar(userId: string, limit = 10) {
    return prisma.agent.findMany({
      where: { userId, deletedAt: null },
      select: { id: true, name: true, color: true, icon: true },
      orderBy: { updatedAt: "desc" },
      take: limit,
    });
  },
};
