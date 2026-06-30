export {
  toolRegistry,
  registerTool,
  ensureToolsBootstrapped,
  getToolRegistry,
  registerBuiltinTools,
  BUILTIN_TOOLS,
} from "@/lib/tools";
export type {
  RegistryTool,
  ToolContext,
  ToolResult,
  ToolDefinition,
} from "@/lib/tools";

// Backward-compatible alias
export type AtlasTool = import("@/lib/tools/types").RegistryTool;

import { ensureToolsBootstrapped } from "@/lib/tools";
ensureToolsBootstrapped();
