import { NotFoundError } from "@/lib/errors";
import { matchAgentToRole } from "@/lib/workflow/context";
import { ROLE_LABELS } from "@/lib/workflow/types";
import type { WorkflowAgentRole } from "@/lib/workflow/types";
import { agentRepository } from "@/repositories/agent.repository";
import {
  workflowRepository,
  workflowRunRepository,
} from "@/repositories/workflow.repository";

const DEFAULT_NODES: Array<{
  role: WorkflowAgentRole;
  label: string;
  order: number;
  parallelGroup: number | null;
}> = [
  { role: "PLANNER", label: "Planner", order: 0, parallelGroup: null },
  { role: "RESEARCH", label: "Research", order: 1, parallelGroup: null },
  { role: "CODING", label: "Coding", order: 2, parallelGroup: 2 },
  { role: "DOCS", label: "Documentation", order: 2, parallelGroup: 2 },
  { role: "REVIEW", label: "Reviewer", order: 3, parallelGroup: null },
];

export const workflowService = {
  async getWorkflowGraph(coordinatorAgentId: string, userId: string) {
    const coordinator = await agentRepository.findById(coordinatorAgentId, userId);
    if (!coordinator) throw new NotFoundError("Agent");

    const [agents] = await agentRepository.list(userId, {
      page: 1,
      limit: 50,
      status: "active",
      sort: "updatedAt",
      order: "desc",
    });

    const agentPool = agents.map((a) => ({
      id: a.id,
      name: a.name,
      description: a.description,
      goal: a.goal,
      color: a.color,
    }));

    const nodesWithAgents = DEFAULT_NODES.map((node) => ({
      ...node,
      roleLabel: ROLE_LABELS[node.role],
      agentId: matchAgentToRole(node.role, agentPool, new Set(), coordinatorAgentId),
      agentName:
        agentPool.find(
          (a) =>
            a.id ===
            matchAgentToRole(node.role, agentPool, new Set(), coordinatorAgentId)
        )?.name ?? coordinator.name,
    }));

    await workflowRepository.upsertDefault(
      coordinatorAgentId,
      userId,
      nodesWithAgents.map((n) => ({
        role: n.role,
        label: n.label,
        order: n.order,
        parallelGroup: n.parallelGroup,
        agentId: n.agentId,
      }))
    );

    const runs = await workflowRunRepository.listForCoordinator(
      coordinatorAgentId,
      userId,
      10
    );

    return {
      coordinator: {
        id: coordinator.id,
        name: coordinator.name,
        color: coordinator.color,
      },
      nodes: nodesWithAgents,
      agents: agentPool,
      recentRuns: runs.map((r) => ({
        id: r.id,
        prompt: r.userPrompt.slice(0, 100),
        status: r.status,
        taskCount: r._count.tasks,
        createdAt: r.createdAt.toISOString(),
      })),
    };
  },

  async getRun(runId: string, userId: string) {
    const run = await workflowRunRepository.findById(runId, userId);
    if (!run) throw new NotFoundError("Workflow run");
    return run;
  },

  async listRuns(coordinatorAgentId: string, userId: string) {
    return workflowRunRepository.listForCoordinator(coordinatorAgentId, userId);
  },
};
