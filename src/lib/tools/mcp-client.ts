import { nanoid } from "nanoid";
import type { McpDiscoveredTool } from "@/lib/tools/types";

export interface McpJsonRpcRequest {
  jsonrpc: "2.0";
  id: string | number;
  method: string;
  params?: Record<string, unknown>;
}

export interface McpJsonRpcResponse {
  jsonrpc: "2.0";
  id: string | number;
  result?: unknown;
  error?: { code: number; message: string; data?: unknown };
}

export interface McpClientConfig {
  url: string;
  authToken?: string | null;
  headers?: Record<string, string> | null;
  timeoutMs?: number;
}

export class McpClient {
  private config: McpClientConfig;
  private sessionId: string | null = null;
  private initialized = false;

  constructor(config: McpClientConfig) {
    this.config = config;
  }

  private buildHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(this.config.headers ?? {}),
    };
    if (this.config.authToken) {
      headers.Authorization = `Bearer ${this.config.authToken}`;
    }
    if (this.sessionId) {
      headers["Mcp-Session-Id"] = this.sessionId;
    }
    return headers;
  }

  private async rpc(method: string, params?: Record<string, unknown>): Promise<unknown> {
    const body: McpJsonRpcRequest = {
      jsonrpc: "2.0",
      id: nanoid(),
      method,
      params,
    };

    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(),
      this.config.timeoutMs ?? 15_000
    );

    try {
      const res = await fetch(this.config.url, {
        method: "POST",
        headers: this.buildHeaders(),
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      const sessionHeader = res.headers.get("Mcp-Session-Id");
      if (sessionHeader) this.sessionId = sessionHeader;

      if (!res.ok) {
        throw new Error(`MCP server returned HTTP ${res.status}`);
      }

      const json = (await res.json()) as McpJsonRpcResponse;
      if (json.error) {
        throw new Error(json.error.message ?? "MCP RPC error");
      }
      return json.result;
    } finally {
      clearTimeout(timer);
    }
  }

  async initialize(): Promise<void> {
    await this.rpc("initialize", {
      protocolVersion: "2024-11-05",
      capabilities: {},
      clientInfo: { name: "atlas-ai", version: "1.0.0" },
    });
    await this.rpc("notifications/initialized");
    this.initialized = true;
  }

  async healthCheck(): Promise<{ ok: boolean; latencyMs: number; error?: string }> {
    const start = Date.now();
    try {
      if (!this.initialized) await this.initialize();
      await this.rpc("ping").catch(() => null);
      return { ok: true, latencyMs: Date.now() - start };
    } catch (error) {
      return {
        ok: false,
        latencyMs: Date.now() - start,
        error: error instanceof Error ? error.message : "Health check failed",
      };
    }
  }

  async listTools(): Promise<McpDiscoveredTool[]> {
    if (!this.initialized) await this.initialize();
    const result = (await this.rpc("tools/list")) as {
      tools?: Array<{
        name: string;
        description?: string;
        inputSchema?: Record<string, unknown>;
      }>;
    };

    return (result.tools ?? []).map((t) => ({
      name: t.name,
      description: t.description ?? "",
      inputSchema: t.inputSchema ?? { type: "object", properties: {} },
    }));
  }

  async callTool(name: string, args: Record<string, unknown>): Promise<unknown> {
    if (!this.initialized) await this.initialize();
    const result = (await this.rpc("tools/call", { name, arguments: args })) as {
      content?: Array<{ type: string; text?: string }>;
      isError?: boolean;
    };

    if (result.isError) {
      throw new Error(
        result.content?.map((c) => c.text).join("\n") ?? "MCP tool returned an error"
      );
    }

    const text = result.content
      ?.filter((c) => c.type === "text")
      .map((c) => c.text)
      .join("\n");

    return text ?? result;
  }

  async disconnect(): Promise<void> {
    this.initialized = false;
    this.sessionId = null;
  }
}
