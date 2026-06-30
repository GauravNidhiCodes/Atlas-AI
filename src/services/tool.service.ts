import { NotFoundError } from "@/lib/errors";
import { logActivity, ActivityActions } from "@/lib/logging/activity";
import { ensureToolsBootstrapped, getToolRegistry } from "@/lib/tools";
import type { ToolContext, ToolResult } from "@/lib/tools/types";
import {
  agentToolRepository,
  toolExecutionRepository,
  toolRepository,
} from "@/repositories/tool.repository";
import { agentRepository } from "@/repositories/agent.repository";
import type { Prisma } from "@prisma/client";

const CATEGORY_MAP: Record<string, Prisma.ToolCreateInput["category"]> = {
  utility: "UTILITY",
  search: "SEARCH",
  communication: "COMMUNICATION",
  development: "DEVELOPMENT",
  data: "DATA",
};

async function requireAgent(agentId: string, userId: string) {
  const agent = await agentRepository.findById(agentId, userId);
  if (!agent) throw new NotFoundError("Agent");
  return agent;
}

export const toolService = {
  async bootstrapRegistry() {
    ensureToolsBootstrapped();
    const registry = getToolRegistry();
    const definitions = registry.getDefinitions();

    for (const def of definitions) {
      await toolRepository.upsert({
        name: def.name,
        displayName: def.name.replace(/_/g, " "),
        description: def.description,
        category: CATEGORY_MAP[def.category] ?? "UTILITY",
        icon: def.icon,
        source: "BUILTIN",
        inputSchema: def.parameters as Prisma.InputJsonValue,
        permissions: def.permissions as Prisma.InputJsonValue,
      });
    }

    return definitions.length;
  },

  async listForAgent(agentId: string, userId: string) {
    await requireAgent(agentId, userId);
    ensureToolsBootstrapped();
    await this.bootstrapRegistry();
    await this.syncAgentDefaults(agentId);

    const agentTools = await agentToolRepository.listForAgent(agentId);
    const [totalExec, successExec, failedExec, byTool] =
      await toolExecutionRepository.getStatsForAgent(agentId, userId);

    const usageMap = new Map(
      byTool.map((r) => {
        const count =
          typeof r._count === "object" && r._count !== null
            ? (r._count as { toolName: number }).toolName
            : 0;
        return [
          r.toolName,
          { count, lastAt: r._max?.createdAt ?? null },
        ] as const;
      })
    );

    const tools = agentTools.map((at) => {
      const usage = usageMap.get(at.tool.name);
      return {
        id: at.tool.id,
        name: at.tool.name,
        displayName: at.tool.displayName,
        description: at.tool.description,
        category: at.tool.category,
        icon: at.tool.icon,
        source: at.tool.source,
        permissions: at.tool.permissions,
        isEnabled: at.isEnabled && at.tool.isEnabled,
        agentEnabled: at.isEnabled,
        globalEnabled: at.tool.isEnabled,
        executionCount: usage?.count ?? 0,
        lastExecutedAt: usage?.lastAt?.toISOString() ?? null,
      };
    });

    return {
      tools,
      stats: {
        totalExecutions: totalExec,
        successfulExecutions: successExec,
        failedExecutions: failedExec,
      },
    };
  },

  async syncAgentDefaults(agentId: string) {
    const allTools = await toolRepository.findAllEnabled();
    await agentToolRepository.ensureDefaults(
      agentId,
      allTools.map((t) => t.id)
    );
  },

  async setAgentToolEnabled(
    agentId: string,
    userId: string,
    toolId: string,
    isEnabled: boolean
  ) {
    await requireAgent(agentId, userId);
    await agentToolRepository.setEnabled(agentId, toolId, isEnabled);
    return { toolId, isEnabled };
  },

  async execute(
    toolName: string,
    input: unknown,
    context: ToolContext,
    executor: (input: unknown, ctx: ToolContext) => Promise<ToolResult>
  ): Promise<ToolResult> {
    const tool = await toolRepository.findByName(toolName);
    const start = Date.now();

    const execution = await toolExecutionRepository.create({
      toolId: tool?.id,
      toolName,
      agentId: context.agentId,
      userId: context.userId,
      conversationId: context.conversationId,
      input: input as Prisma.InputJsonValue,
      status: "RUNNING",
    });

    try {
      const result = await executor(input, context);
      const durationMs = Date.now() - start;

      await toolExecutionRepository.complete(execution.id, {
        output: result.output as Prisma.InputJsonValue,
        status: result.success ? "COMPLETED" : "FAILED",
        durationMs,
        error: result.error,
      });

      await logActivity({
        userId: context.userId,
        agentId: context.agentId,
        action: ActivityActions.TOOL_EXECUTED,
        resource: "tool",
        resourceId: execution.id,
        metadata: { toolName, success: result.success, durationMs },
      });

      return { ...result, durationMs };
    } catch (error) {
      const durationMs = Date.now() - start;
      const message = error instanceof Error ? error.message : "Tool execution failed";

      await toolExecutionRepository.complete(execution.id, {
        status: "FAILED",
        durationMs,
        error: message,
      });

      return { success: false, output: null, error: message, durationMs };
    }
  },

  async getExecutions(
    agentId: string,
    userId: string,
    page = 1,
    limit = 20
  ) {
    await requireAgent(agentId, userId);
    const [executions, total] = await toolExecutionRepository.listForAgent(
      agentId,
      userId,
      { page, limit }
    );

    return {
      executions: executions.map((e) => ({
        id: e.id,
        toolName: e.toolName,
        toolId: e.toolId,
        input: e.input,
        output: e.output,
        status: e.status,
        durationMs: e.durationMs,
        error: e.error,
        createdAt: e.createdAt.toISOString(),
      })),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    };
  },

  async getUsageStats(userId: string) {
    return toolExecutionRepository.groupByToolName(userId);
  },
};
