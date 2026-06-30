export type AgentLoopStepType =
  | "think"
  | "plan"
  | "choose_tool"
  | "execute"
  | "observe"
  | "respond";

export type AgentLoopStepStatus = "pending" | "running" | "completed" | "failed";

export interface AgentLoopStep {
  id: string;
  type: AgentLoopStepType;
  status: AgentLoopStepStatus;
  content: string;
  metadata?: Record<string, unknown>;
  durationMs?: number;
  startedAt?: Date;
  completedAt?: Date;
}

export interface AgentLoopConfig {
  agentId: string;
  userId: string;
  conversationId: string;
  systemPrompt: string;
  model: string;
  temperature: number;
  maxIterations?: number;
  enabledTools?: string[];
}

export interface AgentLoopResult {
  response: string;
  steps: AgentLoopStep[];
  toolExecutions: Array<{
    toolName: string;
    input: unknown;
    output: unknown;
    durationMs: number;
  }>;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  totalDurationMs: number;
}

export interface AgentLoopEvent {
  type: "step_start" | "step_update" | "step_complete" | "tool_execute" | "response_chunk" | "complete" | "error";
  step?: AgentLoopStep;
  chunk?: string;
  result?: AgentLoopResult;
  error?: string;
}

export const STEP_LABELS: Record<AgentLoopStepType, string> = {
  think: "Thinking",
  plan: "Planning",
  choose_tool: "Choosing tool",
  execute: "Executing",
  observe: "Observing",
  respond: "Responding",
};

export const STEP_DESCRIPTIONS: Record<AgentLoopStepType, string> = {
  think: "Analyzing the request and context",
  plan: "Formulating an approach",
  choose_tool: "Selecting the right tool for the task",
  execute: "Running the selected tool",
  observe: "Processing tool results",
  respond: "Generating the final response",
};
