import type { Tool } from "ai";
import { ensureToolsBootstrapped, getToolRegistry } from "@/lib/tools";
import { buildAiToolSet } from "@/lib/tools/adapter";
import type { ToolContext } from "@/lib/tools/types";
import { agentToolRepository } from "@/repositories/tool.repository";
import { toolService } from "@/services/tool.service";
import { mcpService } from "@/services/mcp.service";

export type ToolStreamPhase =
  | "selecting"
  | "running"
  | "processing"
  | "generating";

export interface ToolExecutionEvent {
  phase: ToolStreamPhase;
  toolName?: string;
  message: string;
  input?: unknown;
  output?: unknown;
  durationMs?: number;
  success?: boolean;
}

export const toolExecutionService = {
  async getEnabledToolsForAgent(agentId: string, userId: string) {
    await toolService.bootstrapRegistry();
    await toolService.syncAgentDefaults(agentId);

    const agentTools = await agentToolRepository.getEnabledToolNames(agentId);
    const enabledNames = new Set(agentTools.map((at) => at.tool.name));

    ensureToolsBootstrapped();
    const registry = getToolRegistry();
    const builtin = registry.getEnabled().filter((t) => enabledNames.has(t.name));

    const mcpTools = await mcpService.getEnabledMcpTools(agentId, userId);

    return [...builtin, ...mcpTools];
  },

  async buildAiToolSet(
    agentId: string,
    userId: string,
    conversationId: string | undefined,
    onEvent?: (event: ToolExecutionEvent) => void
  ): Promise<Record<string, Tool>> {
    const tools = await this.getEnabledToolsForAgent(agentId, userId);
    if (tools.length === 0) return {};

    const context: ToolContext = { agentId, userId, conversationId };

    return buildAiToolSet(
      tools,
      async (name, input, ctx) => {
        onEvent?.({
          phase: "running",
          toolName: name,
          message: `Running ${name.replace(/_/g, " ")}...`,
          input,
        });

        const registry = getToolRegistry();
        const mcpTool = tools.find((t) => t.name === name && name.startsWith("mcp_"));

        let result;
        if (mcpTool) {
          result = await toolService.execute(name, input, ctx, async (inp) =>
            mcpService.executeMcpTool(agentId, userId, name, inp as Record<string, unknown>)
          );
        } else {
          result = await toolService.execute(name, input, ctx, async (inp, c) =>
            registry.execute(name, inp, c)
          );
        }

        onEvent?.({
          phase: "processing",
          toolName: name,
          message: result.success ? "Processing result..." : "Tool failed",
          input,
          output: result.output,
          durationMs: result.durationMs,
          success: result.success,
        });

        return result;
      },
      context
    );
  },
};
