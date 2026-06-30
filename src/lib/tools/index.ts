import { toolRegistry } from "./registry";
import { registerBuiltinTools } from "./builtins";

let bootstrapped = false;

export function ensureToolsBootstrapped(): void {
  if (bootstrapped) return;
  registerBuiltinTools();
  bootstrapped = true;
}

export { toolRegistry } from "./registry";
export { registerTool } from "./registry";
export { registerBuiltinTools, BUILTIN_TOOLS } from "./builtins";
export type {
  RegistryTool,
  ToolContext,
  ToolResult,
  ToolDefinition,
  ToolCategory,
  ToolPermission,
  McpDiscoveredTool,
} from "./types";

export function getToolRegistry() {
  ensureToolsBootstrapped();
  return toolRegistry;
}
