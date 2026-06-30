import { tool as aiTool } from "ai";
import type { Tool } from "ai";
import { z } from "zod";
import type { RegistryTool, ToolContext } from "./types";

export function registryToolToAiTool(
  registryTool: RegistryTool,
  executeFn: (name: string, input: unknown, context: ToolContext) => Promise<unknown>
): Tool {
  const schema =
    registryTool.inputSchema instanceof z.ZodObject
      ? registryTool.inputSchema
      : z.object({ input: registryTool.inputSchema });

  return aiTool({
    description: registryTool.description,
    inputSchema: schema,
    execute: async (input) => {
      const result = await executeFn(registryTool.name, input, {
        agentId: "",
        userId: "",
      });
      return result;
    },
  });
}

export function buildAiToolSet(
  tools: RegistryTool[],
  executeFn: (
    name: string,
    input: unknown,
    context: ToolContext
  ) => Promise<{ success: boolean; output: unknown; error?: string }>,
  context: ToolContext
): Record<string, Tool> {
  const set: Record<string, Tool> = {};

  for (const t of tools) {
    const schema =
      t.inputSchema instanceof z.ZodObject
        ? t.inputSchema
        : z.object({ input: t.inputSchema });

    set[t.name] = aiTool({
      description: t.description,
      inputSchema: schema,
      execute: async (input) => {
        const result = await executeFn(t.name, input, context);
        if (!result.success) {
          return { error: result.error ?? "Tool execution failed" };
        }
        return result.output;
      },
    });
  }

  return set;
}
