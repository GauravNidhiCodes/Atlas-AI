import { logActivity, ActivityActions } from "@/lib/logging/activity";
import { toolRepository, toolExecutionRepository } from "@/repositories/tool.repository";
import type { ToolContext, ToolResult } from "@/lib/ai/tools/types";
import type { Prisma } from "@prisma/client";

const CATEGORY_MAP: Record<string, Prisma.ToolCreateInput["category"]> = {
  utility: "UTILITY",
  search: "SEARCH",
  communication: "COMMUNICATION",
  development: "DEVELOPMENT",
  data: "DATA",
};

export const toolService = {
  async syncRegistryTools(
    tools: Array<{
      name: string;
      description: string;
      category: string;
      inputSchema: Record<string, unknown>;
    }>
  ) {
    for (const tool of tools) {
      await toolRepository.upsert({
        name: tool.name,
        displayName: tool.name.replace(/_/g, " "),
        description: tool.description,
        category: CATEGORY_MAP[tool.category] ?? "UTILITY",
        inputSchema: tool.inputSchema as Prisma.InputJsonValue,
      });
    }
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

  async getUsageStats(userId: string) {
    return toolExecutionRepository.groupByToolName(userId);
  },
};
