"use client";

import { motion } from "framer-motion";
import {
  Brain,
  ListOrdered,
  Wrench,
  Play,
  Eye,
  MessageSquare,
  CheckCircle2,
  Loader2,
  XCircle,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { Badge } from "@/components/ui/badge";
import type { AgentLoopStep } from "@/lib/ai/agent-loop";
import { STEP_LABELS, STEP_DESCRIPTIONS } from "@/lib/ai/agent-loop";

const stepIcons: Record<string, React.ElementType> = {
  think: Brain,
  plan: ListOrdered,
  choose_tool: Wrench,
  execute: Play,
  observe: Eye,
  respond: MessageSquare,
};

interface ReasoningTimelineProps {
  steps: AgentLoopStep[];
}

export function ReasoningTimeline({ steps }: ReasoningTimelineProps) {
  if (steps.length === 0) return null;

  return (
    <div className="mx-auto max-w-3xl px-4 lg:px-6 py-3">
      <div className="rounded-lg border border-border bg-card/50 p-4">
        <p className="text-xs font-medium text-muted-foreground mb-3 uppercase tracking-wider">
          Reasoning
        </p>
        <div className="space-y-2">
          {steps.map((step, index) => (
            <ReasoningStep key={step.id} step={step} index={index} />
          ))}
        </div>
      </div>
    </div>
  );
}

function ReasoningStep({ step, index }: { step: AgentLoopStep; index: number }) {
  const Icon = stepIcons[step.type] ?? Brain;
  const isRunning = step.status === "running";
  const isFailed = step.status === "failed";
  const isCompleted = step.status === "completed";

  return (
    <motion.div
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.05, duration: 0.2 }}
      className="flex items-start gap-3"
    >
      <div
        className={cn(
          "flex h-6 w-6 shrink-0 items-center justify-center rounded-md",
          isRunning && "bg-blue-500/10",
          isCompleted && "bg-emerald-500/10",
          isFailed && "bg-red-500/10",
          step.status === "pending" && "bg-muted"
        )}
      >
        {isRunning ? (
          <Loader2 className="h-3 w-3 animate-spin text-blue-400" />
        ) : isFailed ? (
          <XCircle className="h-3 w-3 text-red-400" />
        ) : isCompleted ? (
          <CheckCircle2 className="h-3 w-3 text-emerald-400" />
        ) : (
          <Icon className="h-3 w-3 text-muted-foreground" />
        )}
      </div>
      <div className="flex-1 min-w-0 pt-0.5">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium">{STEP_LABELS[step.type]}</span>
          {step.durationMs !== undefined && (
            <span className="text-xs text-muted-foreground">
              {step.durationMs}ms
            </span>
          )}
        </div>
        <p className="text-xs text-muted-foreground mt-0.5 truncate">
          {step.content || STEP_DESCRIPTIONS[step.type]}
        </p>
      </div>
    </motion.div>
  );
}

interface ToolExecutionCardProps {
  toolName: string;
  input: unknown;
  output: unknown;
  durationMs: number;
  status?: "completed" | "running" | "failed";
}

export function ToolExecutionCard({
  toolName,
  input,
  output,
  durationMs,
  status = "completed",
}: ToolExecutionCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-lg border border-border bg-card p-3"
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <Wrench className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="text-xs font-medium font-mono">{toolName}</span>
        </div>
        <div className="flex items-center gap-2">
          <Badge
            variant={status === "completed" ? "success" : status === "failed" ? "error" : "info"}
          >
            {status}
          </Badge>
          <span className="text-xs text-muted-foreground">{durationMs}ms</span>
        </div>
      </div>
      <div className="space-y-2">
        <div>
          <p className="text-xs text-muted-foreground mb-1">Input</p>
          <pre className="text-xs font-mono bg-muted/50 rounded p-2 overflow-x-auto">
            {JSON.stringify(input, null, 2)}
          </pre>
        </div>
        {output !== undefined && (
          <div>
            <p className="text-xs text-muted-foreground mb-1">Output</p>
            <pre className="text-xs font-mono bg-muted/50 rounded p-2 overflow-x-auto">
              {JSON.stringify(output, null, 2)}
            </pre>
          </div>
        )}
      </div>
    </motion.div>
  );
}
