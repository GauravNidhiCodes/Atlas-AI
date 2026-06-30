import { prisma } from "@/lib/db/prisma";
import type { KnowledgeDocumentStatus, Prisma } from "@prisma/client";

export const knowledgeDocumentRepository = {
  findById(id: string, agentId: string) {
    return prisma.knowledgeFile.findFirst({
      where: { id, agentId },
      include: { _count: { select: { chunks: true } } },
    });
  },

  list(agentId: string) {
    return prisma.knowledgeFile.findMany({
      where: { agentId },
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { chunks: true } } },
    });
  },

  create(data: Prisma.KnowledgeFileCreateInput) {
    return prisma.knowledgeFile.create({ data });
  },

  updateStatus(
    id: string,
    data: {
      status?: KnowledgeDocumentStatus;
      progress?: number;
      chunkCount?: number;
      errorMessage?: string | null;
      indexedAt?: Date | null;
      metadata?: Prisma.InputJsonValue;
    }
  ) {
    return prisma.knowledgeFile.update({
      where: { id },
      data,
    });
  },

  delete(id: string, agentId: string) {
    return prisma.knowledgeFile.deleteMany({
      where: { id, agentId },
    });
  },
};
