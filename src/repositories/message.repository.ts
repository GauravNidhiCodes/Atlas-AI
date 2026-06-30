import { prisma } from "@/lib/db/prisma";
import type { Prisma, MessageRole } from "@prisma/client";

export const messageRepository = {
  create(data: {
    conversationId: string;
    role: MessageRole;
    content: string;
    metadata?: Prisma.InputJsonValue;
    tokenCount?: number;
    latencyMs?: number;
  }) {
    return prisma.message.create({ data });
  },

  listByConversation(conversationId: string, limit = 50) {
    return prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: "asc" },
      take: limit,
    });
  },

  getRecentHistory(conversationId: string, limit = 20) {
    return prisma.message.findMany({
      where: {
        conversationId,
        role: { in: ["USER", "ASSISTANT"] },
      },
      orderBy: { createdAt: "desc" },
      take: limit,
    });
  },
};
