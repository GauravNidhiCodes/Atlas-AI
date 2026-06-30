import { generateText } from "ai";
import { buildAgentSystemPrompt, getChatModel } from "@/lib/ai/chat-model";
import { buildSharedContextBlock } from "@/lib/workflow/context";
import type { SharedContext, TaskMetrics } from "@/lib/workflow/types";
import { agentRepository } from "@/repositories/agent.repository";
import { retrievalService } from "@/services/retrieval.service";

export interface AgentRunResult {
  output: string;
  metrics: TaskMetrics;
}

export const agentRunnerService = {
  async runSubtask(params: {
    agentId: string;
    userId: string;
    taskTitle: string;
    taskDescription: string;
    sharedContext: SharedContext;
    onThinking?: (message: string) => void;
  }): Promise<AgentRunResult> {
    const startedAt = Date.now();
    const agent = await agentRepository.findById(params.agentId, params.userId);
    if (!agent) throw new Error("Agent not found");

    params.onThinking?.(`${agent.name} is analyzing the task...`);

    const contextBlock = buildSharedContextBlock(
      params.sharedContext.userPrompt,
      params.sharedContext.priorResults
    );

    const query = `${params.taskTitle}: ${params.taskDescription}`;
    const chatContext = await retrievalService.buildChatContext(
      params.agentId,
      params.userId,
      query,
      buildAgentSystemPrompt(agent)
    );

    const memoryHits = chatContext.memory?.memories.length ?? 0;
    const knowledgeHits = chatContext.knowledge?.chunks.length ?? 0;

    const system = `${chatContext.systemPrompt}

You are executing one subtask in a multi-agent workflow.
Subtask: ${params.taskTitle}
Instructions: ${params.taskDescription}

Focus only on your assigned subtask. Be concise and actionable.`;

    params.onThinking?.(`${agent.name} is generating output...`);

    const { text, usage } = await generateText({
      model: getChatModel(agent.model),
      system,
      prompt: contextBlock,
      temperature: agent.temperature,
    });

    return {
      output: text.trim(),
      metrics: {
        latencyMs: Date.now() - startedAt,
        tokenCount: usage?.totalTokens,
        memoryHits,
        knowledgeHits,
        toolCalls: 0,
      },
    };
  },
};
