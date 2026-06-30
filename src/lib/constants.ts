export const AGENT_ICONS = [
  "bot", "brain", "sparkles", "zap", "code", "search",
  "message", "shield", "chart", "book", "globe", "cpu",
] as const;

export const AGENT_COLORS = [
  "#6366f1", "#8b5cf6", "#ec4899", "#ef4444",
  "#f97316", "#eab308", "#22c55e", "#14b8a6",
  "#06b6d4", "#3b82f6",
] as const;

export const AI_MODELS: Array<{
  id: string;
  name: string;
  provider: string;
  disabled?: boolean;
}> = [
  { id: "gpt-4o", name: "GPT-4o", provider: "OpenAI" },
  { id: "gpt-4o-mini", name: "GPT-4o Mini", provider: "OpenAI" },
  { id: "gpt-4-turbo", name: "GPT-4 Turbo", provider: "OpenAI" },
  { id: "claude-sonnet-4", name: "Claude Sonnet 4", provider: "Anthropic", disabled: true },
  { id: "gemini-2.0-flash", name: "Gemini 2.0 Flash", provider: "Google", disabled: true },
];

export const TOOL_CATEGORIES = {
  utility: { label: "Utility", color: "#6366f1" },
  search: { label: "Search", color: "#06b6d4" },
  communication: { label: "Communication", color: "#ec4899" },
  development: { label: "Development", color: "#22c55e" },
  data: { label: "Data", color: "#f97316" },
} as const;

export function formatRelativeTime(date: Date): string {
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function formatNumber(n: number): string {
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
  return n.toString();
}

export function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}
