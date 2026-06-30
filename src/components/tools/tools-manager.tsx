"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Wrench,
  Loader2,
  Plug,
  History,
  Search,
  Calculator,
  Clock,
  Cloud,
  Globe,
  FileText,
  Braces,
  Hash,
  Type,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { parseApiResponse } from "@/lib/api/client";
import { formatRelativeTime } from "@/lib/constants";

const ICON_MAP: Record<string, React.ElementType> = {
  calculator: Calculator,
  search: Search,
  clock: Clock,
  cloud: Cloud,
  globe: Globe,
  "file-text": FileText,
  braces: Braces,
  hash: Hash,
  text: Type,
  wrench: Wrench,
  plug: Plug,
};

interface AgentTool {
  id: string;
  name: string;
  displayName: string;
  description: string;
  category: string;
  icon: string;
  source: string;
  isEnabled: boolean;
  executionCount: number;
  lastExecutedAt: string | null;
}

interface ToolExecution {
  id: string;
  toolName: string;
  input: unknown;
  output: unknown;
  status: string;
  durationMs: number | null;
  error: string | null;
  createdAt: string;
}

interface McpServer {
  id: string;
  name: string;
  description: string;
  url: string;
  status: string;
  isEnabled: boolean;
  lastConnectedAt: string | null;
  lastError: string | null;
  tools: Array<{ id: string; name: string }>;
}

interface ToolsManagerProps {
  agentId: string;
}

export function ToolsManager({ agentId }: ToolsManagerProps) {
  const [tools, setTools] = useState<AgentTool[]>([]);
  const [executions, setExecutions] = useState<ToolExecution[]>([]);
  const [mcpServers, setMcpServers] = useState<McpServer[]>([]);
  const [stats, setStats] = useState({ totalExecutions: 0, successfulExecutions: 0, failedExecutions: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [mcpName, setMcpName] = useState("");
  const [mcpUrl, setMcpUrl] = useState("");
  const [connecting, setConnecting] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    try {
      const [toolsRes, execRes, mcpRes] = await Promise.all([
        fetch(`/api/agents/${agentId}/tools`),
        fetch(`/api/agents/${agentId}/tools/executions?limit=10`),
        fetch(`/api/agents/${agentId}/mcp`),
      ]);
      const toolsData = await parseApiResponse<{ tools: AgentTool[]; stats: typeof stats }>(toolsRes);
      const execData = await parseApiResponse<{ executions: ToolExecution[] }>(execRes);
      const mcpData = await parseApiResponse<{ servers: McpServer[] }>(mcpRes);
      setTools(toolsData.tools);
      setStats(toolsData.stats);
      setExecutions(execData.executions);
      setMcpServers(mcpData.servers);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load tools");
    } finally {
      setLoading(false);
    }
  }, [agentId]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const toggleTool = async (toolId: string, isEnabled: boolean) => {
    try {
      await parseApiResponse(
        await fetch(`/api/agents/${agentId}/tools/${toolId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isEnabled }),
        })
      );
      setTools((prev) =>
        prev.map((t) => (t.id === toolId ? { ...t, isEnabled } : t))
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update tool");
    }
  };

  const addMcpServer = async () => {
    if (!mcpName.trim() || !mcpUrl.trim()) return;
    try {
      await parseApiResponse(
        await fetch(`/api/agents/${agentId}/mcp`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: mcpName.trim(), url: mcpUrl.trim() }),
        })
      );
      setMcpName("");
      setMcpUrl("");
      await fetchAll();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to add MCP server");
    }
  };

  const connectMcp = async (serverId: string) => {
    setConnecting(serverId);
    try {
      await parseApiResponse(
        await fetch(`/api/agents/${agentId}/mcp/${serverId}/connect`, {
          method: "POST",
        })
      );
      await fetchAll();
    } catch (e) {
      setError(e instanceof Error ? e.message : "MCP connection failed");
    } finally {
      setConnecting(null);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error && <p className="text-xs text-destructive text-center">{error}</p>}

      <div className="grid grid-cols-3 gap-3">
        <Card className="border-border/60">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Total executions</p>
            <p className="text-xl font-semibold">{stats.totalExecutions}</p>
          </CardContent>
        </Card>
        <Card className="border-border/60">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Successful</p>
            <p className="text-xl font-semibold text-emerald-400">{stats.successfulExecutions}</p>
          </CardContent>
        </Card>
        <Card className="border-border/60">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Failed</p>
            <p className="text-xl font-semibold text-red-400">{stats.failedExecutions}</p>
          </CardContent>
        </Card>
      </div>

      <section>
        <h2 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
          Installed tools
        </h2>
        <div className="space-y-2">
          {tools.map((tool) => {
            const Icon = ICON_MAP[tool.icon] ?? Wrench;
            return (
              <Card key={tool.id} className="border-border/60">
                <CardContent className="p-4 flex items-start gap-4">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-muted">
                    <Icon className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium">{tool.displayName}</span>
                      <Badge variant="outline" className="text-[10px]">{tool.category}</Badge>
                      {tool.source === "MCP" && (
                        <Badge variant="info" className="text-[10px]">MCP</Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">{tool.description}</p>
                    <p className="text-xs text-muted-foreground mt-2">
                      {tool.executionCount} executions
                      {tool.lastExecutedAt &&
                        ` · Last used ${formatRelativeTime(new Date(tool.lastExecutedAt))}`}
                    </p>
                  </div>
                  <label className="flex items-center gap-2 shrink-0 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={tool.isEnabled}
                      onChange={(e) => toggleTool(tool.id, e.target.checked)}
                      className="rounded border-border"
                    />
                    <span className="text-xs text-muted-foreground">Enabled</span>
                  </label>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
          MCP servers
        </h2>
        <Card className="border-border/60 mb-3">
          <CardContent className="p-4 space-y-3">
            <div className="flex flex-col sm:flex-row gap-2">
              <Input
                value={mcpName}
                onChange={(e) => setMcpName(e.target.value)}
                placeholder="Server name"
              />
              <Input
                value={mcpUrl}
                onChange={(e) => setMcpUrl(e.target.value)}
                placeholder="https://mcp.example.com/mcp"
              />
              <Button size="sm" onClick={addMcpServer} disabled={!mcpName.trim() || !mcpUrl.trim()}>
                Add server
              </Button>
            </div>
          </CardContent>
        </Card>
        <div className="space-y-2">
          {mcpServers.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No MCP servers configured</p>
          ) : (
            mcpServers.map((server) => (
              <Card key={server.id} className="border-border/60">
                <CardContent className="p-4 flex items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <Plug className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm font-medium">{server.name}</span>
                      <McpStatusBadge status={server.status} />
                    </div>
                    <p className="text-xs text-muted-foreground mt-1 truncate">{server.url}</p>
                    {server.lastError && (
                      <p className="text-xs text-destructive mt-1">{server.lastError}</p>
                    )}
                    <p className="text-xs text-muted-foreground mt-1">
                      {server.tools.length} tool{server.tools.length === 1 ? "" : "s"} discovered
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={connecting === server.id}
                    onClick={() => connectMcp(server.id)}
                  >
                    {connecting === server.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      "Connect"
                    )}
                  </Button>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </section>

      <section>
        <Card className="border-border/60">
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2">
              <History className="h-4 w-4" />
              Execution history
            </CardTitle>
          </CardHeader>
          <CardContent>
            {executions.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">No executions yet</p>
            ) : (
              <div className="space-y-2">
                {executions.map((exec) => (
                  <div
                    key={exec.id}
                    className="rounded-md border border-border/60 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-medium">{exec.toolName}</span>
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={
                            exec.status === "COMPLETED"
                              ? "success"
                              : exec.status === "FAILED"
                                ? "error"
                                : "info"
                          }
                        >
                          {exec.status.toLowerCase()}
                        </Badge>
                        {exec.durationMs != null && (
                          <span className="text-muted-foreground">{exec.durationMs}ms</span>
                        )}
                      </div>
                    </div>
                    <p className="text-muted-foreground mt-1">
                      {formatRelativeTime(new Date(exec.createdAt))}
                    </p>
                    {exec.error && (
                      <p className="text-destructive mt-1">{exec.error}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}

function McpStatusBadge({ status }: { status: string }) {
  const variant =
    status === "CONNECTED" ? "success" : status === "ERROR" ? "error" : "outline";
  return (
    <Badge variant={variant} className="text-[10px]">
      {status.toLowerCase()}
    </Badge>
  );
}

export function ToolStatusBanner({
  message,
  toolName,
}: {
  message: string;
  toolName?: string;
}) {
  return (
    <div
      className={cn(
        "border-b border-border/60 bg-amber-500/5 px-4 py-2 text-xs text-muted-foreground",
        "flex items-center gap-2"
      )}
      role="status"
      aria-live="polite"
    >
      <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
      <Wrench className="h-3.5 w-3.5 shrink-0" />
      <span>
        {message}
        {toolName && (
          <span className="font-mono text-foreground ml-1">{toolName}</span>
        )}
      </span>
    </div>
  );
}
