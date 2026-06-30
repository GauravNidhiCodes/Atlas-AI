import type { WorkflowAgentRole } from "./types";
import { ROLE_KEYWORDS } from "./types";

export function matchAgentToRole(
  role: WorkflowAgentRole,
  agents: Array<{ id: string; name: string; description: string; goal: string }>,
  excludeIds: Set<string>,
  coordinatorId: string
): string {
  const candidates = agents.filter(
    (a) => a.id !== coordinatorId && !excludeIds.has(a.id)
  );

  if (candidates.length === 0) {
    return coordinatorId;
  }

  const keywords = ROLE_KEYWORDS[role] ?? [];
  if (keywords.length === 0) {
    return candidates[0].id;
  }

  let best = candidates[0];
  let bestScore = 0;

  for (const agent of candidates) {
    const haystack = `${agent.name} ${agent.description} ${agent.goal}`.toLowerCase();
    const score = keywords.reduce(
      (sum, kw) => sum + (haystack.includes(kw) ? 1 : 0),
      0
    );
    if (score > bestScore) {
      bestScore = score;
      best = agent;
    }
  }

  return best.id;
}

export function buildSharedContextBlock(
  userPrompt: string,
  priorResults: Array<{ role: string; agentName: string; title: string; output: string }>
): string {
  if (priorResults.length === 0) {
    return `User request:\n${userPrompt}`;
  }

  const prior = priorResults
    .map((r) => `[${r.role} — ${r.agentName}] ${r.title}:\n${r.output.slice(0, 2000)}`)
    .join("\n\n---\n\n");

  return `User request:\n${userPrompt}\n\nPrior agent outputs (use as context, do not repeat verbatim):\n${prior}`;
}
