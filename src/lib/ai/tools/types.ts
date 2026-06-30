import { z } from "zod";

export interface ToolContext {
  agentId: string;
  userId: string;
  conversationId?: string;
}

export interface ToolResult {
  success: boolean;
  output: unknown;
  error?: string;
  durationMs: number;
}

export interface AtlasTool<TInput = unknown> {
  name: string;
  description: string;
  category: "utility" | "search" | "communication" | "development" | "data";
  inputSchema: z.ZodType<TInput>;
  execute(input: TInput, context: ToolContext): Promise<ToolResult>;
  isEnabled?: boolean;
}

export interface ToolDefinition {
  name: string;
  description: string;
  category: AtlasTool["category"];
  parameters: Record<string, unknown>;
}
