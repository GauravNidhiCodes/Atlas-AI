import { z } from "zod";

export type ToolCategory =
  | "utility"
  | "search"
  | "communication"
  | "development"
  | "data";

export type ToolPermission = "network" | "filesystem" | "compute" | "external_api";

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

export interface RegistryTool<TInput = unknown> {
  id: string;
  name: string;
  description: string;
  icon: string;
  category: ToolCategory;
  permissions: ToolPermission[];
  inputSchema: z.ZodType<TInput>;
  isEnabled?: boolean;
  execute(input: TInput, context: ToolContext): Promise<ToolResult>;
}

export interface ToolDefinition {
  id: string;
  name: string;
  description: string;
  icon: string;
  category: ToolCategory;
  permissions: ToolPermission[];
  parameters: Record<string, unknown>;
}

export interface McpDiscoveredTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}
