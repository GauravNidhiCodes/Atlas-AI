import { prisma } from "@/lib/db/prisma";
import { toolExecutionRepository } from "@/repositories/tool.repository";

export const analyticsService = {
  async getDashboardStats(userId: string) {
    const [agentCount, conversationCount, memoryCount, recentMessages, toolExecutions] =
      await Promise.all([
        prisma.agent.count({ where: { userId, deletedAt: null } }),
        prisma.conversation.count({ where: { userId } }),
        prisma.memory.count({ where: { userId } }),
        prisma.message.findMany({
          where: {
            conversation: { userId },
            latencyMs: { not: null },
          },
          select: { latencyMs: true, createdAt: true },
          take: 100,
          orderBy: { createdAt: "desc" },
        }),
        toolExecutionRepository.groupByToolName(userId),
      ]);

    const avgLatency =
      recentMessages.length > 0
        ? Math.round(
            recentMessages.reduce((s, m) => s + (m.latencyMs ?? 0), 0) /
              recentMessages.length
          )
        : 0;

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);

    const messages = await prisma.message.findMany({
      where: {
        conversation: { userId },
        createdAt: { gte: sevenDaysAgo },
      },
      select: { createdAt: true },
    });

    const dayLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const dailyActivity = Array.from({ length: 7 }, (_, i) => {
      const date = new Date();
      date.setDate(date.getDate() - (6 - i));
      const dayStr = date.toISOString().split("T")[0];
      const count = messages.filter(
        (m) => m.createdAt.toISOString().split("T")[0] === dayStr
      ).length;
      return { day: dayLabels[date.getDay() === 0 ? 6 : date.getDay() - 1], count };
    });

    return {
      stats: { agentCount, conversationCount, memoryCount, avgLatencyMs: avgLatency },
      toolUsage: toolExecutions.map((t) => ({
        name: t.toolName,
        count: t._count.toolName,
      })),
      dailyActivity,
    };
  },
};
