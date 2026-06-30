import { prisma } from "@/lib/db/prisma";
import type { Prisma, ToolExecutionStatus } from "@prisma/client";

export const toolRepository = {
  findByName(name: string) {
    return prisma.tool.findUnique({ where: { name } });
  },

  findAllEnabled() {
    return prisma.tool.findMany({ where: { isEnabled: true } });
  },

  upsert(data: {
    name: string;
    displayName: string;
    description: string;
    category: Prisma.ToolCreateInput["category"];
    inputSchema: Prisma.InputJsonValue;
  }) {
    return prisma.tool.upsert({
      where: { name: data.name },
      update: {
        displayName: data.displayName,
        description: data.description,
        category: data.category,
        inputSchema: data.inputSchema,
      },
      create: data,
    });
  },
};

export const toolExecutionRepository = {
  create(data: {
    toolId?: string;
    toolName: string;
    agentId: string;
    userId: string;
    conversationId?: string;
    input: Prisma.InputJsonValue;
    status?: ToolExecutionStatus;
  }) {
    return prisma.toolExecution.create({ data });
  },

  complete(
    id: string,
    data: {
      output?: Prisma.InputJsonValue;
      status: ToolExecutionStatus;
      durationMs?: number;
      error?: string;
    }
  ) {
    return prisma.toolExecution.update({ where: { id }, data });
  },

  groupByToolName(userId: string, limit = 5) {
    return prisma.toolExecution.groupBy({
      by: ["toolName"],
      where: { userId },
      _count: { toolName: true },
      orderBy: { _count: { toolName: "desc" } },
      take: limit,
    });
  },
};
