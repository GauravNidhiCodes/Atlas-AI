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

  findById(id: string, conversationId: string) {
    return prisma.message.findFirst({
      where: { id, conversationId },
    });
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

  findLastByRole(conversationId: string, role: MessageRole) {
    return prisma.message.findFirst({
      where: { conversationId, role },
      orderBy: { createdAt: "desc" },
    });
  },

  update(
    id: string,
    data: {
      content?: string;
      metadata?: Prisma.InputJsonValue;
    }
  ) {
    return prisma.message.update({
      where: { id },
      data,
    });
  },

  deleteById(id: string) {
    return prisma.message.delete({ where: { id } });
  },

  deleteAfter(conversationId: string, afterCreatedAt: Date) {
    return prisma.message.deleteMany({
      where: {
        conversationId,
        createdAt: { gt: afterCreatedAt },
      },
    });
  },
};
