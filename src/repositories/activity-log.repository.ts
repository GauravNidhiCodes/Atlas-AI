import { prisma } from "@/lib/db/prisma";
import type { Prisma } from "@prisma/client";
import type { LogActivityInput } from "@/lib/logging/activity";

export const activityLogRepository = {
  create(input: LogActivityInput) {
    return prisma.activityLog.create({
      data: {
        userId: input.userId,
        agentId: input.agentId,
        action: input.action,
        resource: input.resource,
        resourceId: input.resourceId,
        metadata: input.metadata as Prisma.InputJsonValue,
        ipAddress: input.ipAddress,
        userAgent: input.userAgent,
      },
    });
  },

  listByUser(userId: string, limit = 50) {
    return prisma.activityLog.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: limit,
    });
  },

  countByAction(userId: string, action: string) {
    return prisma.activityLog.count({ where: { userId, action } });
  },
};

export const agentStepRepository = {
  create(data: Prisma.AgentStepCreateInput) {
    return prisma.agentStep.create({ data });
  },

  update(id: string, data: Prisma.AgentStepUpdateInput) {
    return prisma.agentStep.update({ where: { id }, data });
  },
};
