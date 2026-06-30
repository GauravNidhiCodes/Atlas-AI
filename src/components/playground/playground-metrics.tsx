"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils/cn";
import { Card, CardContent } from "@/components/ui/card";
import { formatDuration } from "@/lib/constants";

interface MetricCardProps {
  label: string;
  value: string;
  sublabel?: string;
}

export function MetricCard({ label, value, sublabel }: MetricCardProps) {
  return (
    <Card className="border-border/60">
      <CardContent className="p-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-lg font-semibold tracking-tight mt-0.5 font-mono">{value}</p>
        {sublabel && (
          <p className="text-xs text-muted-foreground mt-0.5">{sublabel}</p>
        )}
      </CardContent>
    </Card>
  );
}

interface PlaygroundMetricsProps {
  latencyMs: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  toolCalls: number;
  memoryRetrieved: number;
  executionTimeMs: number;
}

export function PlaygroundMetricsPanel({
  latencyMs,
  promptTokens,
  completionTokens,
  totalTokens,
  toolCalls,
  memoryRetrieved,
  executionTimeMs,
}: PlaygroundMetricsProps) {
  const metrics = [
    { label: "Latency", value: formatDuration(latencyMs) },
    { label: "Prompt tokens", value: promptTokens.toString() },
    { label: "Completion tokens", value: completionTokens.toString() },
    { label: "Total tokens", value: totalTokens.toString() },
    { label: "Tool calls", value: toolCalls.toString() },
    { label: "Memory retrieved", value: memoryRetrieved.toString() },
    { label: "Execution time", value: formatDuration(executionTimeMs) },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {metrics.map((metric, i) => (
        <motion.div
          key={metric.label}
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: i * 0.05 }}
        >
          <MetricCard {...metric} />
        </motion.div>
      ))}
    </div>
  );
}

interface StepOutputProps {
  steps: Array<{ type: string; content: string; durationMs?: number; status: string }>;
}

export function StepOutputPanel({ steps }: StepOutputProps) {
  return (
    <Card className="border-border/60">
      <CardContent className="p-4">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
          Reasoning steps
        </p>
        <div className="space-y-2 font-mono text-xs">
          {steps.map((step, i) => (
            <div
              key={i}
              className={cn(
                "flex items-start gap-2 p-2 rounded-md",
                step.status === "completed" && "bg-emerald-500/5",
                step.status === "running" && "bg-blue-500/5",
                step.status === "failed" && "bg-red-500/5"
              )}
            >
              <span className="text-muted-foreground shrink-0 w-20">
                {step.type}
              </span>
              <span className="flex-1 text-foreground/80">{step.content}</span>
              {step.durationMs !== undefined && (
                <span className="text-muted-foreground shrink-0">
                  {step.durationMs}ms
                </span>
              )}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
