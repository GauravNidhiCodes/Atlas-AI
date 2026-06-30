import { NotFoundError } from "@/lib/errors";
import { McpClient } from "@/lib/tools/mcp-client";
import { z } from "zod";
import type { McpDiscoveredTool, RegistryTool, ToolResult } from "@/lib/tools/types";
import { agentRepository } from "@/repositories/agent.repository";
import { mcpServerRepository, toolRepository } from "@/repositories/tool.repository";
import type { Prisma } from "@prisma/client";

async function requireAgent(agentId: string, userId: string) {
  const agent = await agentRepository.findById(agentId, userId);
  if (!agent) throw new NotFoundError("Agent");
  return agent;
}

function mcpToolName(serverId: string, toolName: string) {
  return `mcp_${serverId}_${toolName}`;
}

export const mcpService = {
  async listServers(agentId: string, userId: string) {
    await requireAgent(agentId, userId);
    return mcpServerRepository.listForAgent(agentId, userId);
  },

  async createServer(
    agentId: string,
    userId: string,
    input: {
      name: string;
      description?: string;
      url: string;
      transport?: "HTTP" | "SSE";
      authToken?: string;
      headers?: Record<string, string>;
    }
  ) {
    await requireAgent(agentId, userId);

    return mcpServerRepository.create({
      name: input.name,
      description: input.description ?? "",
      url: input.url,
      transport: input.transport ?? "HTTP",
      authToken: input.authToken,
      headers: (input.headers ?? {}) as Prisma.InputJsonValue,
      agent: { connect: { id: agentId } },
      user: { connect: { id: userId } },
    });
  },

  async updateServer(
    agentId: string,
    userId: string,
    serverId: string,
    input: {
      name?: string;
      description?: string;
      url?: string;
      authToken?: string;
      isEnabled?: boolean;
    }
  ) {
    await requireAgent(agentId, userId);
    const server = await mcpServerRepository.findById(serverId, agentId, userId);
    if (!server) throw new NotFoundError("MCP server");

    return mcpServerRepository.update(serverId, {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.url !== undefined ? { url: input.url } : {}),
      ...(input.authToken !== undefined ? { authToken: input.authToken } : {}),
      ...(input.isEnabled !== undefined ? { isEnabled: input.isEnabled } : {}),
    });
  },

  async deleteServer(agentId: string, userId: string, serverId: string) {
    await requireAgent(agentId, userId);
    const result = await mcpServerRepository.delete(serverId, agentId, userId);
    if (result.count === 0) throw new NotFoundError("MCP server");
  },

  async connect(agentId: string, userId: string, serverId: string) {
    await requireAgent(agentId, userId);
    const server = await mcpServerRepository.findById(serverId, agentId, userId);
    if (!server) throw new NotFoundError("MCP server");

    await mcpServerRepository.update(serverId, { status: "CONNECTING" });

    const client = new McpClient({
      url: server.url,
      authToken: server.authToken,
      headers: server.headers as Record<string, string> | null,
    });

    try {
      const health = await client.healthCheck();
      if (!health.ok) throw new Error(health.error ?? "Connection failed");

      const discovered = await client.listTools();
      await this.syncDiscoveredTools(serverId, discovered);

      await mcpServerRepository.update(serverId, {
        status: "CONNECTED",
        lastConnectedAt: new Date(),
        lastError: null,
        discoveredTools: discovered as unknown as Prisma.InputJsonValue,
      });

      await client.disconnect();
      return { status: "CONNECTED", toolCount: discovered.length };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Connection failed";
      await mcpServerRepository.update(serverId, {
        status: "ERROR",
        lastError: message,
      });
      throw error;
    }
  },

  async healthCheck(agentId: string, userId: string, serverId: string) {
    await requireAgent(agentId, userId);
    const server = await mcpServerRepository.findById(serverId, agentId, userId);
    if (!server) throw new NotFoundError("MCP server");

    const client = new McpClient({
      url: server.url,
      authToken: server.authToken,
      headers: server.headers as Record<string, string> | null,
    });

    const health = await client.healthCheck();
    await mcpServerRepository.update(serverId, {
      status: health.ok ? "CONNECTED" : "ERROR",
      lastError: health.error ?? null,
      ...(health.ok ? { lastConnectedAt: new Date() } : {}),
    });

    return health;
  },

  async syncDiscoveredTools(serverId: string, discovered: McpDiscoveredTool[]) {
    for (const t of discovered) {
      const name = mcpToolName(serverId, t.name);
      await toolRepository.upsert({
        name,
        displayName: t.name,
        description: t.description || `MCP tool: ${t.name}`,
        category: "UTILITY",
        icon: "plug",
        source: "MCP",
        inputSchema: t.inputSchema as Prisma.InputJsonValue,
        permissions: ["external_api"] as Prisma.InputJsonValue,
        mcpServerId: serverId,
      });
    }
  },

  async getEnabledMcpTools(agentId: string, userId: string): Promise<RegistryTool[]> {
    const servers = await mcpServerRepository.listForAgent(agentId, userId);
    const enabled = servers.filter((s) => s.isEnabled && s.status === "CONNECTED");
    const tools: RegistryTool[] = [];

    for (const server of enabled) {
      for (const dbTool of server.tools) {
        if (!dbTool.isEnabled) continue;
        tools.push({
          id: dbTool.id,
          name: dbTool.name,
          description: dbTool.description,
          icon: dbTool.icon,
          category: "utility",
          permissions: ["external_api"],
          inputSchema: z.record(z.string(), z.unknown()),
          async execute(input) {
            return mcpService.executeMcpTool(
              agentId,
              userId,
              dbTool.name,
              input as Record<string, unknown>
            );
          },
        });
      }
    }

    return tools;
  },

  async executeMcpTool(
    agentId: string,
    userId: string,
    toolName: string,
    input: Record<string, unknown>
  ): Promise<ToolResult> {
    const dbTool = await toolRepository.findByName(toolName);
    if (!dbTool?.mcpServerId) {
      return { success: false, output: null, error: "MCP tool not found", durationMs: 0 };
    }

    const server = await mcpServerRepository.findById(
      dbTool.mcpServerId,
      agentId,
      userId
    );
    if (!server) {
      return { success: false, output: null, error: "MCP server not found", durationMs: 0 };
    }

    const originalName = toolName.replace(`mcp_${server.id}_`, "");
    const client = new McpClient({
      url: server.url,
      authToken: server.authToken,
      headers: server.headers as Record<string, string> | null,
    });

    const start = Date.now();
    try {
      const output = await client.callTool(originalName, input);
      await client.disconnect();
      return { success: true, output, durationMs: Date.now() - start };
    } catch (error) {
      return {
        success: false,
        output: null,
        error: error instanceof Error ? error.message : "MCP tool call failed",
        durationMs: Date.now() - start,
      };
    }
  },
};
