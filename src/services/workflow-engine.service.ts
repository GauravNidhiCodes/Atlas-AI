import { nanoid } from "nanoid";
import { NotFoundError } from "@/lib/errors";
import { decomposeUserRequest, aggregateResults } from "@/lib/workflow/planner";
import { matchAgentToRole } from "@/lib/workflow/context";
import type {
  PlannedSubtask,
  SharedContext,
  TaskMetrics,
  WorkflowAgentRole,
  WorkflowAnalytics,
  WorkflowStreamEvent,
} from "@/lib/workflow/types";
import { ROLE_LABELS } from "@/lib/workflow/types";
import { agentRepository } from "@/repositories/agent.repository";
import {
  agentMessageRepository,
  workflowRunRepository,
  workflowTaskRepository,
} from "@/repositories/workflow.repository";
import { agentRunnerService } from "@/services/agent-runner.service";

type SendFn = (event: WorkflowStreamEvent) => void;

export const workflowEngineService = {
  async executeRun(params: {
    coordinatorAgentId: string;
    userId: string;
    userPrompt: string;
    send: SendFn;
    signal?: AbortSignal;
  }): Promise<{ runId: string; finalResponse: string }> {
    const coordinator = await agentRepository.findById(
      params.coordinatorAgentId,
      params.userId
    );
    if (!coordinator) throw new NotFoundError("Agent");

    const [agentsList] = await agentRepository.list(params.userId, {
      page: 1,
      limit: 50,
      status: "active",
      sort: "updatedAt",
      order: "desc",
    });
    const agentPool = agentsList.map((a) => ({
      id: a.id,
      name: a.name,
      description: a.description,
      goal: a.goal,
    }));

    const run = await workflowRunRepository.create({
      userPrompt: params.userPrompt,
      status: "RUNNING",
      startedAt: new Date(),
      user: { connect: { id: params.userId } },
      coordinatorAgent: { connect: { id: params.coordinatorAgentId } },
    });

    params.send({ type: "workflow_start", runId: run.id, prompt: params.userPrompt });
    params.send({ type: "planning", message: "Coordinator is decomposing the task..." });

    const planned = await decomposeUserRequest(
      params.userPrompt,
      coordinator.model,
      agentPool.filter((a) => a.id !== params.coordinatorAgentId)
    );

    const assigned = assignAgentsToRole(
      planned,
      agentPool,
      params.coordinatorAgentId
    );

    const taskRecords = assigned.map((t) => ({
      id: nanoid(),
      runId: run.id,
      agentId: t.agentId,
      role: t.role,
      title: t.title,
      description: t.description,
      status: "PENDING" as const,
      order: t.order,
      parallelGroup: t.parallelGroup,
      input: t.description,
    }));

    await workflowTaskRepository.createMany(taskRecords);

    const agentNameMap = new Map(agentPool.map((a) => [a.id, a.name]));

    params.send({
      type: "tasks_planned",
      tasks: taskRecords.map((t) => ({
        id: t.id,
        role: t.role,
        title: t.title,
        agentName: agentNameMap.get(t.agentId) ?? "Agent",
        order: t.order,
        parallelGroup: t.parallelGroup,
      })),
    });

    const sharedContext: SharedContext = {
      userPrompt: params.userPrompt,
      priorResults: [],
    };

    const analytics: WorkflowAnalytics = {
      totalDurationMs: 0,
      totalTokens: 0,
      taskCount: taskRecords.length,
      completedTasks: 0,
      failedTasks: 0,
      memoryHits: 0,
      knowledgeHits: 0,
      toolCalls: 0,
      agentLatencies: {},
      tokensPerAgent: {},
    };

    const runStartedAt = Date.now();

    const groups = groupTasksByExecutionWave(taskRecords);

    for (const wave of groups) {
      if (params.signal?.aborted) break;

      await Promise.all(
        wave.map(async (task) => {
          const agentName = agentNameMap.get(task.agentId) ?? "Agent";

          params.send({
            type: "task_start",
            taskId: task.id,
            agentName,
            role: task.role,
            title: task.title,
          });

          await workflowTaskRepository.update(task.id, {
            status: "RUNNING",
            startedAt: new Date(),
          });

          try {
            const result = await agentRunnerService.runSubtask({
              agentId: task.agentId,
              userId: params.userId,
              taskTitle: task.title,
              taskDescription: task.description,
              sharedContext,
              onThinking: (msg) =>
                params.send({
                  type: "task_thinking",
                  taskId: task.id,
                  agentName,
                  message: msg,
                }),
            });

            await workflowTaskRepository.update(task.id, {
              status: "COMPLETED",
              output: result.output,
              completedAt: new Date(),
              metrics: result.metrics as object,
            });

            await agentMessageRepository.create({
              taskSummary: task.title,
              context: task.description.slice(0, 500),
              output: result.output.slice(0, 2000),
              run: { connect: { id: run.id } },
              workflowTask: { connect: { id: task.id } },
              sender: { connect: { id: task.agentId } },
              receiver: { connect: { id: params.coordinatorAgentId } },
            });

            params.send({
              type: "agent_message",
              message: {
                sender: agentName,
                receiver: coordinator.name,
                task: task.title,
                output: result.output.slice(0, 300) + (result.output.length > 300 ? "…" : ""),
              },
            });

            sharedContext.priorResults.push({
              role: task.role,
              agentName,
              title: task.title,
              output: result.output,
            });

            accumulateMetrics(analytics, agentName, result.metrics);
            analytics.completedTasks++;

            params.send({
              type: "task_complete",
              taskId: task.id,
              agentName,
              title: task.title,
              output: result.output,
              metrics: result.metrics,
            });
          } catch (error) {
            const message = error instanceof Error ? error.message : "Task failed";
            await workflowTaskRepository.update(task.id, {
              status: "FAILED",
              error: message,
              completedAt: new Date(),
            });
            analytics.failedTasks++;
            params.send({
              type: "task_failed",
              taskId: task.id,
              agentName,
              error: message,
            });
          }
        })
      );
    }

    params.send({ type: "aggregating", message: "Coordinator is synthesizing results..." });

    const completedTasks = await workflowTaskRepository.listByRun(run.id);
    const results = completedTasks
      .filter((t) => t.status === "COMPLETED" && t.output)
      .map((t) => ({
        role: ROLE_LABELS[t.role] ?? t.role,
        agentName: t.agent.name,
        title: t.title,
        output: t.output!,
      }));

    let finalResponse: string;
    try {
      finalResponse = await aggregateResults(
        params.userPrompt,
        results,
        coordinator.model,
        coordinator.name
      );
    } catch {
      finalResponse = results.map((r) => r.output).join("\n\n---\n\n");
    }

    analytics.totalDurationMs = Date.now() - runStartedAt;

    await workflowRunRepository.update(run.id, {
      status: analytics.failedTasks === taskRecords.length ? "FAILED" : "COMPLETED",
      finalResponse,
      completedAt: new Date(),
      analytics: analytics as object,
    });

    params.send({
      type: "workflow_complete",
      runId: run.id,
      finalResponse,
      analytics,
    });

    return { runId: run.id, finalResponse };
  },
};

function assignAgentsToRole(
  planned: PlannedSubtask[],
  agents: Array<{ id: string; name: string; description: string; goal: string }>,
  coordinatorId: string
): Array<PlannedSubtask & { agentId: string }> {
  const used = new Set<string>();
  return planned.map((task) => {
    const agentId = matchAgentToRole(task.role, agents, used, coordinatorId);
    if (agentId !== coordinatorId) used.add(agentId);
    return { ...task, agentId };
  });
}

function groupTasksByExecutionWave(
  tasks: Array<{
    id: string;
    order: number;
    parallelGroup: number | null;
    agentId: string;
    role: WorkflowAgentRole;
    title: string;
    description: string;
  }>
) {
  const sorted = [...tasks].sort((a, b) => a.order - b.order);
  const waves: typeof tasks[] = [];
  const seen = new Set<string>();

  for (const task of sorted) {
    if (seen.has(task.id)) continue;

    if (task.parallelGroup != null) {
      const wave = sorted.filter(
        (t) => t.parallelGroup === task.parallelGroup && !seen.has(t.id)
      );
      wave.forEach((t) => seen.add(t.id));
      waves.push(wave);
    } else {
      seen.add(task.id);
      waves.push([task]);
    }
  }

  return waves;
}

function accumulateMetrics(
  analytics: WorkflowAnalytics,
  agentName: string,
  metrics: TaskMetrics
) {
  analytics.memoryHits += metrics.memoryHits;
  analytics.knowledgeHits += metrics.knowledgeHits;
  analytics.toolCalls += metrics.toolCalls;
  analytics.totalTokens += metrics.tokenCount ?? 0;
  analytics.agentLatencies[agentName] =
    (analytics.agentLatencies[agentName] ?? 0) + metrics.latencyMs;
  analytics.tokensPerAgent[agentName] =
    (analytics.tokensPerAgent[agentName] ?? 0) + (metrics.tokenCount ?? 0);
}
