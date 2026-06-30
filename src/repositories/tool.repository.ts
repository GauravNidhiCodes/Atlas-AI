import { prisma } from "@/lib/db/prisma";
import type { Prisma, ToolExecutionStatus } from "@prisma/client";

export const toolRepository = {
  findById(id: string) {
    return prisma.tool.findUnique({ where: { id } });
  },

  findByName(name: string) {
    return prisma.tool.findUnique({ where: { name } });
  },

  findAllEnabled() {
    return prisma.tool.findMany({ where: { isEnabled: true } });
  },

  listAll() {
    return prisma.tool.findMany({ orderBy: { displayName: "asc" } });
  },

  upsert(data: {
    name: string;
    displayName: string;
    description: string;
    category: Prisma.ToolCreateInput["category"];
    icon?: string;
    source?: Prisma.ToolCreateInput["source"];
    inputSchema: Prisma.InputJsonValue;
    permissions?: Prisma.InputJsonValue;
    mcpServerId?: string;
  }) {
    return prisma.tool.upsert({
      where: { name: data.name },
      update: {
        displayName: data.displayName,
        description: data.description,
        category: data.category,
        icon: data.icon,
        source: data.source,
        inputSchema: data.inputSchema,
        permissions: data.permissions,
        mcpServerId: data.mcpServerId,
      },
      create: {
        name: data.name,
        displayName: data.displayName,
        description: data.description,
        category: data.category,
        icon: data.icon ?? "wrench",
        source: data.source ?? "BUILTIN",
        inputSchema: data.inputSchema,
        permissions: data.permissions ?? [],
        mcpServerId: data.mcpServerId,
      },
    });
  },

  setEnabled(id: string, isEnabled: boolean) {
    return prisma.tool.update({ where: { id }, data: { isEnabled } });
  },
};

export const agentToolRepository = {
  listForAgent(agentId: string) {
    return prisma.agentTool.findMany({
      where: { agentId },
      include: { tool: true },
    });
  },

  async ensureDefaults(agentId: string, toolIds: string[]) {
    for (const toolId of toolIds) {
      await prisma.agentTool.upsert({
        where: { agentId_toolId: { agentId, toolId } },
        update: {},
        create: { agentId, toolId, isEnabled: true },
      });
    }
  },

  setEnabled(agentId: string, toolId: string, isEnabled: boolean) {
    return prisma.agentTool.update({
      where: { agentId_toolId: { agentId, toolId } },
      data: { isEnabled },
    });
  },

  getEnabledToolNames(agentId: string) {
    return prisma.agentTool.findMany({
      where: { agentId, isEnabled: true, tool: { isEnabled: true } },
      include: { tool: true },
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

  listForAgent(
    agentId: string,
    userId: string,
    options: { limit?: number; page?: number } = {}
  ) {
    const limit = options.limit ?? 20;
    const skip = ((options.page ?? 1) - 1) * limit;

    return prisma.$transaction([
      prisma.toolExecution.findMany({
        where: { agentId, userId },
        orderBy: { createdAt: "desc" },
        take: limit,
        skip,
        include: { tool: true },
      }),
      prisma.toolExecution.count({ where: { agentId, userId } }),
    ]);
  },

  getStatsForAgent(agentId: string, userId: string) {
    return prisma.$transaction([
      prisma.toolExecution.count({ where: { agentId, userId } }),
      prisma.toolExecution.count({
        where: { agentId, userId, status: "COMPLETED" },
      }),
      prisma.toolExecution.count({
        where: { agentId, userId, status: "FAILED" },
      }),
      prisma.toolExecution.groupBy({
        by: ["toolName"],
        where: { agentId, userId },
        _count: { toolName: true },
        _max: { createdAt: true },
        orderBy: { _count: { toolName: "desc" } },
      }),
    ]);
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

export const mcpServerRepository = {
  listForAgent(agentId: string, userId: string) {
    return prisma.mcpServer.findMany({
      where: { agentId, userId },
      orderBy: { createdAt: "desc" },
      include: { tools: true },
    });
  },

  findById(id: string, agentId: string, userId: string) {
    return prisma.mcpServer.findFirst({
      where: { id, agentId, userId },
      include: { tools: true },
    });
  },

  create(data: Prisma.McpServerCreateInput) {
    return prisma.mcpServer.create({ data });
  },

  update(id: string, data: Prisma.McpServerUpdateInput) {
    return prisma.mcpServer.update({ where: { id }, data });
  },

  delete(id: string, agentId: string, userId: string) {
    return prisma.mcpServer.deleteMany({ where: { id, agentId, userId } });
  },
};
