import { streamText, stepCountIs } from "ai";
import {
  buildAgentSystemPrompt,
  getChatModel,
} from "@/lib/ai/chat-model";
import { toModelMessages } from "@/lib/chat/message-mapper";
import type { ChatStreamEvent } from "@/lib/chat/stream-events";
import type { RetrievalCitation } from "@/lib/knowledge/types";
import { conversationService } from "@/services/conversation.service";
import { memoryExtractionService } from "@/services/memory-extraction.service";
import {
  appendCitationsFooter,
  retrievalService,
} from "@/services/retrieval.service";
import { toolExecutionService } from "@/services/tool-execution.service";
import "@/lib/tools";

interface StreamAssistantParams {
  agentId: string;
  conversationId: string;
  userId: string;
  send: (event: ChatStreamEvent) => void;
  signal: AbortSignal;
}

interface StreamContinueParams extends StreamAssistantParams {
  messageId: string;
}

export async function streamAssistantResponse({
  agentId,
  conversationId,
  userId,
  send,
  signal,
}: StreamAssistantParams): Promise<void> {
  const context = await conversationService.getStreamContext(
    agentId,
    conversationId,
    userId
  );

  const lastUser = [...context.messages]
    .reverse()
    .find((m) => m.role === "USER");

  await runTextStream({
    agentId,
    conversationId,
    userId,
    send,
    signal,
    agent: context.agent,
    messages: context.messages,
    onComplete: async (text, metrics, citations, toolCalls) => {
      const saved = await conversationService.saveAssistantMessage(
        conversationId,
        userId,
        agentId,
        text,
        metrics,
        {
          ...(citations ? { citations } : {}),
          ...(toolCalls?.length ? { toolCalls } : {}),
        }
      );

      if (saved && lastUser) {
        void memoryExtractionService.processTurn({
          agentId,
          userId,
          conversationId,
          userMessage: lastUser.content,
          assistantMessage: text,
          agentModel: context.agent.model,
        });
      }

      return saved;
    },
  });
}

export async function streamRegeneratedResponse({
  agentId,
  conversationId,
  userId,
  send,
  signal,
}: StreamAssistantParams): Promise<void> {
  await conversationService.removeLastAssistant(
    agentId,
    conversationId,
    userId
  );

  await streamAssistantResponse({
    agentId,
    conversationId,
    userId,
    send,
    signal,
  });
}

export async function streamContinueResponse({
  agentId,
  conversationId,
  userId,
  messageId,
  send,
  signal,
}: StreamContinueParams): Promise<void> {
  const { agent, incomplete, history } =
    await conversationService.getContinueContext(
      agentId,
      conversationId,
      messageId,
      userId
    );

  const prefix = incomplete.content;
  send({ type: "stream_start", prefix });

  await runTextStream({
    agentId,
    conversationId,
    userId,
    send,
    signal,
    agent,
    messages: history,
    prefix,
    onComplete: (text, metrics) =>
      conversationService.finalizeContinuedMessage(
        messageId,
        conversationId,
        text,
        metrics
      ),
  });
}

interface RunTextStreamParams {
  agentId: string;
  conversationId: string;
  userId: string;
  send: (event: ChatStreamEvent) => void;
  signal: AbortSignal;
  agent: {
    model: string;
    temperature: number;
    name: string;
    systemPrompt: string;
    personality: string;
    goal: string;
    description: string;
  };
  messages: Array<{ role: string; content: string }>;
  prefix?: string;
  onComplete: (
    text: string,
    metrics?: { tokenCount?: number; latencyMs?: number },
    citations?: RetrievalCitation[],
    toolCalls?: Array<{ toolName: string; success: boolean; durationMs: number }>
  ) => Promise<{ id: string; content: string; createdAt: Date } | null>;
}

async function runTextStream({
  agentId,
  conversationId,
  userId,
  send,
  signal,
  agent,
  messages,
  prefix = "",
  onComplete,
}: RunTextStreamParams): Promise<void> {
  const startedAt = Date.now();
  let continuation = "";
  let finished = false;

  const lastUser = [...messages].reverse().find((m) => m.role === "USER");
  const baseSystem = buildAgentSystemPrompt(agent);

  let system = prefix
    ? `${baseSystem}\n\nContinue your previous response exactly from where it stopped. Do not repeat what was already written:\n"""${prefix}"""`
    : baseSystem;

  let citations: RetrievalCitation[] = [];
  const toolCallLog: Array<{ toolName: string; success: boolean; durationMs: number }> = [];

  if (lastUser && !prefix) {
    const context = await retrievalService.buildChatContext(
      agentId,
      userId,
      lastUser.content,
      baseSystem
    );

    system = context.systemPrompt;
    citations = context.knowledge?.citations ?? [];

    if (context.memory) {
      send({
        type: "memory_context",
        memories: context.memory.memories,
        count: context.memory.memories.length,
      });
    }

    if (context.knowledge) {
      send({
        type: "retrieval_context",
        citations,
        chunkCount: context.knowledge.chunks.length,
      });
    }
  }

  const aiTools = prefix
    ? {}
    : await toolExecutionService.buildAiToolSet(
        agentId,
        userId,
        conversationId,
        (event) => {
          send({
            type: "tool_status",
            phase: event.phase,
            toolName: event.toolName,
            message: event.message,
          });
          if (event.toolName && event.output !== undefined) {
            send({
              type: "tool_result",
              toolName: event.toolName,
              input: event.input,
              output: event.output,
              durationMs: event.durationMs ?? 0,
              success: event.success ?? true,
            });
            toolCallLog.push({
              toolName: event.toolName,
              success: event.success ?? true,
              durationMs: event.durationMs ?? 0,
            });
          }
        }
      );

  const hasTools = Object.keys(aiTools).length > 0;

  if (hasTools && !prefix) {
    send({
      type: "tool_status",
      phase: "selecting",
      message: "Selecting tool...",
    });
  }

  const result = streamText({
    model: getChatModel(agent.model),
    system,
    messages: toModelMessages(
      messages.map((m) => ({
        role: m.role as "USER" | "ASSISTANT" | "SYSTEM" | "TOOL",
        content: m.content,
      }))
    ),
    tools: hasTools ? aiTools : undefined,
    stopWhen: hasTools ? stepCountIs(5) : stepCountIs(1),
    temperature: agent.temperature,
    abortSignal: signal,
    onStepFinish: async ({ toolCalls }) => {
      if (toolCalls.length > 0 && !prefix) {
        send({
          type: "tool_status",
          phase: "generating",
          message: "Generating final response...",
        });
      }
    },
    onFinish: async ({ text, usage }) => {
      if (signal.aborted) return;
      let fullText = prefix + text;
      if (!fullText.trim()) return;

      if (citations.length > 0 && !fullText.includes("**Sources**")) {
        fullText = appendCitationsFooter(fullText, citations);
      }

      finished = true;
      const saved = await onComplete(
        fullText,
        {
          tokenCount: usage?.totalTokens,
          latencyMs: Date.now() - startedAt,
        },
        citations.length > 0 ? citations : undefined,
        toolCallLog.length > 0 ? toolCallLog : undefined
      );
      if (!saved) return;
      send({
        type: "done",
        assistantMessage: {
          id: saved.id,
          role: "ASSISTANT",
          content: saved.content,
          createdAt: saved.createdAt.toISOString(),
          metadata: {
            ...(citations.length > 0 ? { citations } : {}),
            ...(toolCallLog.length > 0 ? { toolCalls: toolCallLog } : {}),
          },
        },
      });
    },
  });

  try {
    for await (const delta of result.textStream) {
      if (signal.aborted) break;
      continuation += delta;
      send({ type: "text", delta });
    }
  } catch (error) {
    send({
      type: "error",
      message:
        error instanceof Error
          ? error.message
          : "The model failed to generate a response",
      retryable: true,
    });
    return;
  }

  if (signal.aborted && !finished) {
    send({ type: "aborted", partial: prefix + continuation });
  }
}
