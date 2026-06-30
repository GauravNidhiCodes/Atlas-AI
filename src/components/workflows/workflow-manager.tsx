"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bot,
  Loader2,
  Play,
  GitBranch,
  Clock,
  Zap,
  Brain,
  BookOpen,
  Wrench,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { parseApiResponse } from "@/lib/api/client";
import type { WorkflowAnalytics, WorkflowStreamEvent } from "@/lib/workflow/types";

interface WorkflowNode {
  role: string;
  roleLabel: string;
  label: string;
  order: number;
  parallelGroup: number | null;
  agentId: string;
  agentName: string;
}

interface WorkflowGraph {
  coordinator: { id: string; name: string; color: string };
  nodes: WorkflowNode[];
  recentRuns: Array<{ id: string; prompt: string; status: string; taskCount: number; createdAt: string }>;
}

interface TimelineEntry {
  id: string;
  type: string;
  message: string;
  agentName?: string;
  status?: "running" | "done" | "error";
  timestamp: Date;
}

interface WorkflowManagerProps {
  agentId: string;
}

export function WorkflowManager({ agentId }: WorkflowManagerProps) {
  const [graph, setGraph] = useState<WorkflowGraph | null>(null);
  const [loading, setLoading] = useState(true);
  const [prompt, setPrompt] = useState("");
  const [running, setRunning] = useState(false);
  const [timeline, setTimeline] = useState<TimelineEntry[]>([]);
  const [activeTasks, setActiveTasks] = useState<Set<string>>(new Set());
  const [finalResponse, setFinalResponse] = useState<string | null>(null);
  const [analytics, setAnalytics] = useState<WorkflowAnalytics | null>(null);
  const [error, setError] = useState("");
  const timelineId = useRef(0);

  const fetchGraph = useCallback(async () => {
    try {
      const res = await fetch(`/api/agents/${agentId}/workflows`);
      const data = await parseApiResponse<WorkflowGraph>(res);
      setGraph(data);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load workflow");
    } finally {
      setLoading(false);
    }
  }, [agentId]);

  useEffect(() => {
    fetchGraph();
  }, [fetchGraph]);

  const addTimeline = (type: string, message: string, agentName?: string, status?: TimelineEntry["status"]) => {
    setTimeline((prev) => [
      ...prev,
      {
        id: String(++timelineId.current),
        type,
        message,
        agentName,
        status,
        timestamp: new Date(),
      },
    ]);
  };

  const runWorkflow = async () => {
    if (!prompt.trim() || running) return;
    setRunning(true);
    setTimeline([]);
    setFinalResponse(null);
    setAnalytics(null);
    setActiveTasks(new Set());
    setError("");

    try {
      const res = await fetch(`/api/agents/${agentId}/workflows`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: prompt.trim() }),
      });

      if (!res.ok || !res.body) {
        throw new Error("Failed to start workflow");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const event = JSON.parse(line.slice(6)) as WorkflowStreamEvent;
            handleEvent(event);
          } catch {
            // skip malformed
          }
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Workflow failed");
    } finally {
      setRunning(false);
      setActiveTasks(new Set());
    }
  };

  const handleEvent = (event: WorkflowStreamEvent) => {
    switch (event.type) {
      case "workflow_start":
        addTimeline("start", "Workflow started", graph?.coordinator.name);
        break;
      case "planning":
        addTimeline("planning", event.message, graph?.coordinator.name, "running");
        break;
      case "tasks_planned":
        addTimeline("planned", `${event.tasks.length} subtasks planned`);
        break;
      case "task_start":
        setActiveTasks((prev) => new Set(prev).add(event.taskId));
        addTimeline("task", `Running: ${event.title}`, event.agentName, "running");
        break;
      case "task_thinking":
        addTimeline("thinking", event.message, event.agentName, "running");
        break;
      case "task_complete":
        setActiveTasks((prev) => {
          const next = new Set(prev);
          next.delete(event.taskId);
          return next;
        });
        addTimeline("complete", `Completed: ${event.title ?? "task"}`, event.agentName, "done");
        break;
      case "task_failed":
        setActiveTasks((prev) => {
          const next = new Set(prev);
          next.delete(event.taskId);
          return next;
        });
        addTimeline("error", event.error, event.agentName, "error");
        break;
      case "agent_message":
        addTimeline(
          "message",
          `${event.message.sender} → ${event.message.receiver ?? "coordinator"}`,
          event.message.sender
        );
        break;
      case "aggregating":
        addTimeline("aggregate", event.message, graph?.coordinator.name, "running");
        break;
      case "workflow_complete":
        setFinalResponse(event.finalResponse);
        setAnalytics(event.analytics);
        addTimeline("done", "Workflow complete", graph?.coordinator.name, "done");
        fetchGraph();
        break;
      case "workflow_error":
        setError(event.message);
        addTimeline("error", event.message, undefined, "error");
        break;
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!graph) return null;

  const sortedNodes = [...graph.nodes].sort((a, b) => a.order - b.order);
  const orderGroups = groupNodesForDisplay(sortedNodes);

  return (
    <div className="space-y-6">
      {error && <p className="text-xs text-destructive text-center">{error}</p>}

      <Card className="border-border/60">
        <CardHeader>
          <CardTitle className="text-sm flex items-center gap-2">
            <GitBranch className="h-4 w-4" />
            Agent workflow graph
          </CardTitle>
        </CardHeader>
        <CardContent>
          <WorkflowGraphViz
            coordinator={graph.coordinator}
            orderGroups={orderGroups}
            activeCount={activeTasks.size}
            running={running}
          />
        </CardContent>
      </Card>

      <Card className="border-border/60">
        <CardHeader>
          <CardTitle className="text-sm">Run collaboration</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Describe a complex task for multiple agents to collaborate on..."
            rows={3}
            disabled={running}
          />
          <Button size="sm" disabled={!prompt.trim() || running} onClick={runWorkflow}>
            {running ? (
              <Loader2 className="h-4 w-4 animate-spin mr-1" />
            ) : (
              <Play className="h-4 w-4 mr-1" />
            )}
            {running ? "Running workflow..." : "Run workflow"}
          </Button>
        </CardContent>
      </Card>

      {(running || timeline.length > 0) && (
        <Card className="border-border/60">
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2">
              <Clock className="h-4 w-4" />
              Execution timeline
              {running && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {timeline.map((entry) => (
                <div key={entry.id} className="flex items-start gap-2 text-xs">
                  <StatusDot status={entry.status} />
                  <div>
                    {entry.agentName && (
                      <span className="font-medium text-foreground">{entry.agentName}: </span>
                    )}
                    <span className="text-muted-foreground">{entry.message}</span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {analytics && (
        <Card className="border-border/60">
          <CardHeader>
            <CardTitle className="text-sm">Analytics</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <Metric icon={Clock} label="Duration" value={`${(analytics.totalDurationMs / 1000).toFixed(1)}s`} />
              <Metric icon={Zap} label="Tokens" value={String(analytics.totalTokens)} />
              <Metric icon={Brain} label="Memory hits" value={String(analytics.memoryHits)} />
              <Metric icon={BookOpen} label="Knowledge hits" value={String(analytics.knowledgeHits)} />
              <Metric icon={Wrench} label="Tool calls" value={String(analytics.toolCalls)} />
              <Metric icon={Bot} label="Tasks" value={`${analytics.completedTasks}/${analytics.taskCount}`} />
            </div>
            {Object.keys(analytics.agentLatencies).length > 0 && (
              <div className="mt-4 space-y-1">
                <p className="text-xs font-medium text-muted-foreground mb-2">Agent latency</p>
                {Object.entries(analytics.agentLatencies).map(([name, ms]) => (
                  <div key={name} className="flex justify-between text-xs">
                    <span>{name}</span>
                    <span className="text-muted-foreground">{ms}ms</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {finalResponse && (
        <Card className="border-border/60">
          <CardHeader>
            <CardTitle className="text-sm">Final response</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm whitespace-pre-wrap leading-relaxed">{finalResponse}</p>
          </CardContent>
        </Card>
      )}

      {graph.recentRuns.length > 0 && (
        <Card className="border-border/60">
          <CardHeader>
            <CardTitle className="text-sm">Recent runs</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {graph.recentRuns.map((run) => (
              <div key={run.id} className="flex items-center justify-between text-xs border-b border-border/40 pb-2">
                <span className="truncate flex-1 mr-2">{run.prompt}</span>
                <Badge variant={run.status === "COMPLETED" ? "success" : run.status === "FAILED" ? "error" : "info"}>
                  {run.status.toLowerCase()}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function groupNodesForDisplay(nodes: WorkflowNode[]) {
  const groups: WorkflowNode[][] = [];
  const seen = new Set<string>();

  for (const node of nodes) {
    const key = `${node.order}-${node.parallelGroup ?? "solo"}`;
    if (seen.has(key)) continue;
    seen.add(key);

    if (node.parallelGroup != null) {
      groups.push(nodes.filter((n) => n.parallelGroup === node.parallelGroup));
    } else {
      groups.push([node]);
    }
  }

  return groups;
}

function WorkflowGraphViz({
  coordinator,
  orderGroups,
  activeCount,
  running,
}: {
  coordinator: { name: string; color: string };
  orderGroups: WorkflowNode[][];
  activeCount: number;
  running: boolean;
}) {
  return (
    <div className="flex flex-col items-center gap-2 py-4">
      <GraphNode label={coordinator.name} sublabel="Coordinator" color={coordinator.color} active={running} />
      <Arrow />
      {orderGroups.map((group, gi) => (
        <div key={gi} className="flex flex-col items-center gap-2 w-full">
          {group.length > 1 ? (
            <div className="flex flex-wrap justify-center gap-3 w-full">
              {group.map((node) => (
                <GraphNode
                  key={`${node.role}-${node.order}`}
                  label={node.agentName}
                  sublabel={node.roleLabel}
                  active={running && activeCount > 0}
                />
              ))}
            </div>
          ) : (
            <GraphNode
              label={group[0].agentName}
              sublabel={group[0].roleLabel}
              active={running && activeCount > 0}
            />
          )}
          {gi < orderGroups.length - 1 && <Arrow />}
        </div>
      ))}
      <Arrow />
      <GraphNode label="Final Answer" sublabel="Aggregation" />
    </div>
  );
}

function GraphNode({
  label,
  sublabel,
  color,
  active,
}: {
  label: string;
  sublabel: string;
  color?: string;
  active?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-lg border px-4 py-2 text-center min-w-[120px] transition-colors",
        active ? "border-amber-400/50 bg-amber-500/5" : "border-border/60 bg-card"
      )}
      style={color ? { borderLeftColor: color, borderLeftWidth: 3 } : undefined}
    >
      <p className="text-xs font-medium">{label}</p>
      <p className="text-[10px] text-muted-foreground">{sublabel}</p>
    </div>
  );
}

function Arrow() {
  return <div className="text-muted-foreground text-lg leading-none">↓</div>;
}

function StatusDot({ status }: { status?: TimelineEntry["status"] }) {
  const color =
    status === "running"
      ? "bg-amber-400 animate-pulse"
      : status === "done"
        ? "bg-emerald-400"
        : status === "error"
          ? "bg-red-400"
          : "bg-muted-foreground/40";
  return <span className={cn("mt-1.5 h-2 w-2 rounded-full shrink-0", color)} />;
}

function Metric({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-md border border-border/60 p-3">
      <div className="flex items-center gap-1.5 text-muted-foreground mb-1">
        <Icon className="h-3.5 w-3.5" />
        <span>{label}</span>
      </div>
      <p className="text-sm font-semibold">{value}</p>
    </div>
  );
}
