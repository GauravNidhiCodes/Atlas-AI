import { prisma } from "@/lib/db/prisma";
import type { Prisma } from "@prisma/client";
import type { ListConversationsInput } from "@/validators/conversation.validator";

function buildListWhere(
  agentId: string,
  userId: string,
  input: ListConversationsInput
): Prisma.ConversationWhereInput {
  const where: Prisma.ConversationWhereInput = { agentId, userId };

  if (input.search?.trim()) {
    where.title = { contains: input.search.trim() };
  }

  return where;
}

export const conversationRepository = {
  findById(id: string, userId: string) {
    return prisma.conversation.findFirst({
      where: { id, userId },
      include: {
        messages: { orderBy: { createdAt: "asc" }, take: 200 },
        _count: { select: { messages: true } },
      },
    });
  },

  findByIdForAgent(id: string, agentId: string, userId: string) {
    return prisma.conversation.findFirst({
      where: { id, agentId, userId },
      include: {
        messages: { orderBy: { createdAt: "asc" }, take: 200 },
        _count: { select: { messages: true } },
      },
    });
  },

  list(agentId: string, userId: string, input: ListConversationsInput) {
    const where = buildListWhere(agentId, userId, input);
    const skip = (input.page - 1) * input.limit;

    return prisma.$transaction([
      prisma.conversation.findMany({
        where,
        orderBy: [{ pinnedAt: "desc" }, { updatedAt: "desc" }],
        skip,
        take: input.limit,
        include: { _count: { select: { messages: true } } },
      }),
      prisma.conversation.count({ where }),
    ]);
  },

  create(data: Prisma.ConversationCreateInput) {
    return prisma.conversation.create({ data });
  },

  update(
    id: string,
    userId: string,
    data: { title?: string; pinnedAt?: Date | null }
  ) {
    return prisma.conversation.updateMany({
      where: { id, userId },
      data,
    });
  },

  updateTitle(id: string, title: string) {
    return prisma.conversation.update({
      where: { id },
      data: { title },
    });
  },

  touch(id: string) {
    return prisma.conversation.update({
      where: { id },
      data: { updatedAt: new Date() },
    });
  },

  delete(id: string, userId: string) {
    return prisma.conversation.deleteMany({
      where: { id, userId },
    });
  },
};
