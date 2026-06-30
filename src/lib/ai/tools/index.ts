import { z } from "zod";
import { registerTool, createPlaceholderTool } from "./registry";

registerTool(
  createPlaceholderTool({
    name: "calculator",
    description: "Perform mathematical calculations and evaluate expressions",
    category: "utility",
    inputSchema: z.object({
      expression: z.string().describe("Mathematical expression to evaluate"),
    }),
  })
);

registerTool(
  createPlaceholderTool({
    name: "web_search",
    description: "Search the web for current information",
    category: "search",
    inputSchema: z.object({
      query: z.string().describe("Search query"),
      limit: z.number().optional().describe("Max results to return"),
    }),
  })
);

registerTool(
  createPlaceholderTool({
    name: "browser",
    description: "Navigate and interact with web pages",
    category: "search",
    inputSchema: z.object({
      url: z.string().describe("URL to navigate to"),
      action: z.enum(["navigate", "click", "extract"]).optional(),
    }),
  })
);

registerTool(
  createPlaceholderTool({
    name: "weather",
    description: "Get current weather and forecasts for a location",
    category: "utility",
    inputSchema: z.object({
      location: z.string().describe("City or coordinates"),
      units: z.enum(["celsius", "fahrenheit"]).optional(),
    }),
  })
);

registerTool(
  createPlaceholderTool({
    name: "email",
    description: "Send and read emails on behalf of the user",
    category: "communication",
    inputSchema: z.object({
      to: z.string().optional(),
      subject: z.string().optional(),
      body: z.string().optional(),
      action: z.enum(["send", "read", "search"]).optional(),
    }),
  })
);

registerTool(
  createPlaceholderTool({
    name: "calendar",
    description: "Manage calendar events and scheduling",
    category: "communication",
    inputSchema: z.object({
      action: z.enum(["list", "create", "update", "delete"]).optional(),
      title: z.string().optional(),
      startTime: z.string().optional(),
      endTime: z.string().optional(),
    }),
  })
);

registerTool(
  createPlaceholderTool({
    name: "code_runner",
    description: "Execute code in a sandboxed environment",
    category: "development",
    inputSchema: z.object({
      language: z.enum(["javascript", "python", "typescript"]),
      code: z.string().describe("Code to execute"),
    }),
  })
);

registerTool(
  createPlaceholderTool({
    name: "filesystem",
    description: "Read and write files in the agent workspace",
    category: "data",
    inputSchema: z.object({
      action: z.enum(["read", "write", "list", "delete"]),
      path: z.string().describe("File or directory path"),
      content: z.string().optional(),
    }),
  })
);

export { toolRegistry } from "./registry";
export type { AtlasTool, ToolContext, ToolResult, ToolDefinition } from "./types";
