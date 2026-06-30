import { prisma } from "@/lib/db/prisma";
import type { Prisma } from "@prisma/client";
import type { ListConversationsInput } from "@/validators/conversation.validator";

export const conversationRepository = {
  findById(id: string, userId: string) {
    return prisma.conversation.findFirst({
      where: { id, userId },
      include: {
        messages: { orderBy: { createdAt: "asc" }, take: 50 },
        _count: { select: { messages: true } },
      },
    });
  },

  list(agentId: string, userId: string, input: ListConversationsInput) {
    const where = { agentId, userId };
    const skip = (input.page - 1) * input.limit;

    return prisma.$transaction([
      prisma.conversation.findMany({
        where,
        orderBy: { updatedAt: "desc" },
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
};
