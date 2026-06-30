import { z } from "zod";
import type { AtlasTool, ToolContext, ToolDefinition, ToolResult } from "./types";

class ToolRegistry {
  private tools = new Map<string, AtlasTool>();

  register<T>(tool: AtlasTool<T>): void {
    if (this.tools.has(tool.name)) {
      throw new Error(`Tool "${tool.name}" is already registered`);
    }
    this.tools.set(tool.name, tool as AtlasTool);
  }

  get(name: string): AtlasTool | undefined {
    return this.tools.get(name);
  }

  getAll(): AtlasTool[] {
    return Array.from(this.tools.values());
  }

  getEnabled(): AtlasTool[] {
    return this.getAll().filter((t) => t.isEnabled !== false);
  }

  getDefinitions(): ToolDefinition[] {
    return this.getEnabled().map((tool) => ({
      name: tool.name,
      description: tool.description,
      category: tool.category,
      parameters: zodToJsonSchema(tool.inputSchema),
    }));
  }

  async execute(
    name: string,
    input: unknown,
    context: ToolContext
  ): Promise<ToolResult> {
    const tool = this.tools.get(name);
    if (!tool) {
      return {
        success: false,
        output: null,
        error: `Tool "${name}" not found`,
        durationMs: 0,
      };
    }

    const start = Date.now();
    try {
      const parsed = tool.inputSchema.parse(input);
      const result = await tool.execute(parsed, context);
      return { ...result, durationMs: Date.now() - start };
    } catch (error) {
      return {
        success: false,
        output: null,
        error: error instanceof Error ? error.message : "Unknown error",
        durationMs: Date.now() - start,
      };
    }
  }
}

function zodToJsonSchema(schema: z.ZodType): Record<string, unknown> {
  if (schema instanceof z.ZodObject) {
    const shape = schema.shape as Record<string, z.ZodType>;
    const properties: Record<string, unknown> = {};
    const required: string[] = [];

    for (const [key, value] of Object.entries(shape)) {
      properties[key] = zodTypeToProperty(value);
      if (!(value instanceof z.ZodOptional)) {
        required.push(key);
      }
    }

    return { type: "object", properties, required };
  }
  return { type: "object", properties: {} };
}

function zodTypeToProperty(schema: z.ZodType): Record<string, unknown> {
  if (schema instanceof z.ZodString) {
    return { type: "string", description: schema.description };
  }
  if (schema instanceof z.ZodNumber) {
    return { type: "number", description: schema.description };
  }
  if (schema instanceof z.ZodBoolean) {
    return { type: "boolean", description: schema.description };
  }
  if (schema instanceof z.ZodOptional) {
    return zodTypeToProperty(schema.unwrap() as z.ZodType);
  }
  return { type: "string" };
}

export const toolRegistry = new ToolRegistry();

export function registerTool<T>(tool: AtlasTool<T>): void {
  toolRegistry.register(tool);
}

export function createPlaceholderTool(config: {
  name: string;
  description: string;
  category: AtlasTool["category"];
  inputSchema?: z.ZodObject<z.ZodRawShape>;
}): AtlasTool {
  const inputSchema = config.inputSchema ?? z.object({ query: z.string().optional() });

  return {
    name: config.name,
    description: config.description,
    category: config.category,
    inputSchema,
    async execute(input, _context): Promise<ToolResult> {
      return {
        success: true,
        output: {
          status: "placeholder",
          message: `${config.name} is not yet connected. Input received:`,
          input,
        },
        durationMs: 0,
      };
    },
  };
}
