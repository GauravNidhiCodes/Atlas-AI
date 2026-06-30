export type { SessionUser } from "@/lib/auth/session";

export interface AgentSummary {
  id: string;
  name: string;
  description: string;
  goal: string;
  systemPrompt: string;
  personality: string;
  temperature: number;
  model: string;
  color: string;
  icon: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface AnalyticsStats {
  agentCount: number;
  conversationCount: number;
  memoryCount: number;
  avgLatencyMs: number;
}

export interface ToolUsageStat {
  name: string;
  count: number;
}

export interface DailyActivity {
  day: string;
  count: number;
}
