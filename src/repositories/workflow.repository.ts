import { prisma } from "@/lib/db/prisma";
import type { Prisma, WorkflowRunStatus, WorkflowTaskStatus } from "@prisma/client";

export const workflowRepository = {
  findByCoordinator(coordinatorAgentId: string, userId: string) {
    return prisma.workflow.findMany({
      where: { coordinatorAgentId, userId },
      include: { nodes: { orderBy: { order: "asc" } } },
      orderBy: { createdAt: "desc" },
    });
  },

  findDefault(coordinatorAgentId: string, userId: string) {
    return prisma.workflow.findFirst({
      where: { coordinatorAgentId, userId, isDefault: true },
      include: { nodes: { orderBy: { order: "asc" } } },
    });
  },

  create(data: Prisma.WorkflowCreateInput) {
    return prisma.workflow.create({
      data,
      include: { nodes: true },
    });
  },

  upsertDefault(
    coordinatorAgentId: string,
    userId: string,
    nodes: Array<{
      role: Prisma.WorkflowNodeCreateWithoutWorkflowInput["role"];
      label: string;
      order: number;
      parallelGroup?: number | null;
      agentId?: string | null;
    }>
  ) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.workflow.findFirst({
        where: { coordinatorAgentId, userId, isDefault: true },
      });

      if (existing) {
        await tx.workflowNode.deleteMany({ where: { workflowId: existing.id } });
        await tx.workflowNode.createMany({
          data: nodes.map((n) => ({
            workflowId: existing.id,
            role: n.role,
            label: n.label,
            order: n.order,
            parallelGroup: n.parallelGroup ?? null,
            agentId: n.agentId ?? null,
          })),
        });
        return tx.workflow.findUniqueOrThrow({
          where: { id: existing.id },
          include: { nodes: { orderBy: { order: "asc" } } },
        });
      }

      return tx.workflow.create({
        data: {
          name: "Default Collaboration",
          description: "Multi-agent workflow with planner, research, coding, and review",
          isDefault: true,
          user: { connect: { id: userId } },
          coordinatorAgent: { connect: { id: coordinatorAgentId } },
          nodes: {
            create: nodes.map((n) => ({
              role: n.role,
              label: n.label,
              order: n.order,
              parallelGroup: n.parallelGroup ?? null,
              ...(n.agentId ? { agent: { connect: { id: n.agentId } } } : {}),
            })),
          },
        },
        include: { nodes: { orderBy: { order: "asc" } } },
      });
    });
  },
};

export const workflowRunRepository = {
  create(data: Prisma.WorkflowRunCreateInput) {
    return prisma.workflowRun.create({ data });
  },

  update(id: string, data: Prisma.WorkflowRunUpdateInput) {
    return prisma.workflowRun.update({ where: { id }, data });
  },

  findById(id: string, userId: string) {
    return prisma.workflowRun.findFirst({
      where: { id, userId },
      include: {
        tasks: { orderBy: { order: "asc" }, include: { agent: true } },
        messages: { orderBy: { createdAt: "asc" }, include: { sender: true, receiver: true } },
        coordinatorAgent: true,
      },
    });
  },

  listForCoordinator(coordinatorAgentId: string, userId: string, limit = 20) {
    return prisma.workflowRun.findMany({
      where: { coordinatorAgentId, userId },
      orderBy: { createdAt: "desc" },
      take: limit,
      include: {
        tasks: { include: { agent: true } },
        _count: { select: { tasks: true, messages: true } },
      },
    });
  },
};

export const workflowTaskRepository = {
  createMany(tasks: Prisma.WorkflowTaskCreateManyInput[]) {
    return prisma.workflowTask.createMany({ data: tasks });
  },

  update(id: string, data: Prisma.WorkflowTaskUpdateInput) {
    return prisma.workflowTask.update({ where: { id }, data });
  },

  listByRun(runId: string) {
    return prisma.workflowTask.findMany({
      where: { runId },
      orderBy: { order: "asc" },
      include: { agent: true },
    });
  },
};

export const agentMessageRepository = {
  create(data: Prisma.AgentMessageCreateInput) {
    return prisma.agentMessage.create({ data });
  },

  listByRun(runId: string) {
    return prisma.agentMessage.findMany({
      where: { runId },
      orderBy: { createdAt: "asc" },
      include: { sender: true, receiver: true },
    });
  },
};
