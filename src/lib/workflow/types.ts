export type WorkflowRunStatus =
  | "PENDING"
  | "RUNNING"
  | "COMPLETED"
  | "FAILED"
  | "CANCELLED";

export type WorkflowTaskStatus =
  | "PENDING"
  | "RUNNING"
  | "COMPLETED"
  | "FAILED"
  | "SKIPPED";

export type WorkflowAgentRole =
  | "COORDINATOR"
  | "PLANNER"
  | "RESEARCH"
  | "CODING"
  | "REVIEW"
  | "DOCS"
  | "CUSTOM";

export interface PlannedSubtask {
  role: WorkflowAgentRole;
  title: string;
  description: string;
  order: number;
  parallelGroup: number | null;
  dependsOnOrders: number[];
}

export interface TaskMetrics {
  latencyMs: number;
  tokenCount?: number;
  memoryHits: number;
  knowledgeHits: number;
  toolCalls: number;
}

export interface WorkflowAnalytics {
  totalDurationMs: number;
  totalTokens: number;
  taskCount: number;
  completedTasks: number;
  failedTasks: number;
  memoryHits: number;
  knowledgeHits: number;
  toolCalls: number;
  agentLatencies: Record<string, number>;
  tokensPerAgent: Record<string, number>;
}

export interface SharedContext {
  userPrompt: string;
  priorResults: Array<{
    role: WorkflowAgentRole;
    agentName: string;
    title: string;
    output: string;
  }>;
}

export type WorkflowStreamEvent =
  | { type: "workflow_start"; runId: string; prompt: string }
  | { type: "planning"; message: string }
  | { type: "tasks_planned"; tasks: Array<{ id: string; role: string; title: string; agentName: string; order: number; parallelGroup: number | null }> }
  | { type: "task_start"; taskId: string; agentName: string; role: string; title: string }
  | { type: "task_thinking"; taskId: string; agentName: string; message: string }
  | { type: "agent_message"; message: { sender: string; receiver?: string; task: string; output: string } }
  | { type: "task_complete"; taskId: string; agentName: string; title?: string; output: string; metrics: TaskMetrics }
  | { type: "task_failed"; taskId: string; agentName: string; error: string }
  | { type: "aggregating"; message: string }
  | { type: "workflow_complete"; runId: string; finalResponse: string; analytics: WorkflowAnalytics }
  | { type: "workflow_error"; message: string };

export const ROLE_LABELS: Record<WorkflowAgentRole, string> = {
  COORDINATOR: "Coordinator",
  PLANNER: "Planner",
  RESEARCH: "Research",
  CODING: "Coding",
  REVIEW: "Review",
  DOCS: "Documentation",
  CUSTOM: "Specialist",
};

export const ROLE_KEYWORDS: Record<WorkflowAgentRole, string[]> = {
  COORDINATOR: ["coordinator", "orchestrat", "manager"],
  PLANNER: ["plan", "project", "coordinator", "strategy"],
  RESEARCH: ["research", "analyst", "search", "investigat"],
  CODING: ["code", "developer", "engineer", "reviewer"],
  REVIEW: ["review", "qa", "quality", "audit"],
  DOCS: ["doc", "writer", "technical", "content"],
  CUSTOM: [],
};
