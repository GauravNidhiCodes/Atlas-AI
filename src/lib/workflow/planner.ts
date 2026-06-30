import { generateObject } from "ai";
import { z } from "zod";
import { getChatModel } from "@/lib/ai/chat-model";
import type { PlannedSubtask, WorkflowAgentRole } from "./types";

const ROLES = [
  "PLANNER",
  "RESEARCH",
  "CODING",
  "REVIEW",
  "DOCS",
  "CUSTOM",
] as const;

const planSchema = z.object({
  subtasks: z.array(
    z.object({
      role: z.enum(ROLES),
      title: z.string(),
      description: z.string(),
      order: z.number().int().min(0),
      parallelGroup: z.number().int().nullable(),
      dependsOnOrders: z.array(z.number().int()).default([]),
    })
  ),
});

export async function decomposeUserRequest(
  userPrompt: string,
  coordinatorModel: string,
  availableAgents: Array<{ name: string; description: string; goal: string }>
): Promise<PlannedSubtask[]> {
  const agentList = availableAgents
    .map((a) => `- ${a.name}: ${a.description || a.goal || "General assistant"}`)
    .join("\n");

  try {
    const { object } = await generateObject({
      model: getChatModel(coordinatorModel),
      schema: planSchema,
      prompt: `You are a task planner for a multi-agent AI system. Decompose the user's request into subtasks for specialized agents.

Available agents:
${agentList}

User request:
"""${userPrompt.slice(0, 4000)}"""

Rules:
- Create 2-5 focused subtasks
- Use roles: PLANNER (break down approach), RESEARCH (gather info), CODING (implement/build), REVIEW (quality check), DOCS (documentation)
- Assign order for sequential steps (0, 1, 2...)
- Use parallelGroup (same number) for tasks that can run in parallel (e.g. CODING and DOCS both group 2)
- dependsOnOrders lists which order numbers must complete first
- Keep descriptions actionable and specific
- Do not include COORDINATOR role (handled separately)`,
      temperature: 0.3,
    });

    return object.subtasks.map((s) => ({
      role: s.role as WorkflowAgentRole,
      title: s.title,
      description: s.description,
      order: s.order,
      parallelGroup: s.parallelGroup,
      dependsOnOrders: s.dependsOnOrders ?? [],
    }));
  } catch {
    return defaultPlan(userPrompt);
  }
}

function defaultPlan(userPrompt: string): PlannedSubtask[] {
  const lower = userPrompt.toLowerCase();
  const tasks: PlannedSubtask[] = [
    {
      role: "PLANNER",
      title: "Plan approach",
      description: `Create a structured plan for: ${userPrompt.slice(0, 200)}`,
      order: 0,
      parallelGroup: null,
      dependsOnOrders: [],
    },
  ];

  if (/research|find|learn|what is|how does/.test(lower)) {
    tasks.push({
      role: "RESEARCH",
      title: "Research topic",
      description: userPrompt,
      order: 1,
      parallelGroup: null,
      dependsOnOrders: [0],
    });
  }

  tasks.push({
    role: "CODING",
    title: "Execute main task",
    description: userPrompt,
    order: tasks.length,
    parallelGroup: null,
    dependsOnOrders: tasks.map((t) => t.order),
  });

  tasks.push({
    role: "REVIEW",
    title: "Review output",
    description: "Review all prior work for quality, accuracy, and completeness",
    order: tasks.length,
    parallelGroup: null,
    dependsOnOrders: tasks.map((t) => t.order),
  });

  return tasks;
}

export async function aggregateResults(
  userPrompt: string,
  taskResults: Array<{ role: string; agentName: string; title: string; output: string }>,
  coordinatorModel: string,
  coordinatorName: string
): Promise<string> {
  const summaries = taskResults
    .map(
      (r, i) =>
        `### ${i + 1}. ${r.title} (${r.role} — ${r.agentName})\n${r.output.slice(0, 3000)}`
    )
    .join("\n\n");

  const { generateText } = await import("ai");
  const { text } = await generateText({
    model: getChatModel(coordinatorModel),
    prompt: `You are ${coordinatorName}, the coordinator agent. Synthesize the following subtask results into one cohesive final response for the user.

Original request:
"""${userPrompt.slice(0, 2000)}"""

Subtask results:
${summaries}

Write a clear, complete final answer. Do not mention internal agent names or the multi-agent process unless helpful.`,
    temperature: 0.5,
  });

  return text.trim();
}
