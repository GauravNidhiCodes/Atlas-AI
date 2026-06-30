import { streamText } from "ai";
import {
  buildAgentSystemPrompt,
  getChatModel,
} from "@/lib/ai/chat-model";
import { toModelMessages } from "@/lib/chat/message-mapper";
import type { ChatStreamEvent } from "@/lib/chat/stream-events";
import type { RetrievalCitation } from "@/lib/knowledge/types";
import { conversationService } from "@/services/conversation.service";
import {
  appendCitationsFooter,
  buildRagSystemPrompt,
  retrievalService,
} from "@/services/retrieval.service";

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

  await runTextStream({
    agentId,
    conversationId,
    userId,
    send,
    signal,
    agent: context.agent,
    messages: context.messages,
    onComplete: (text, metrics, citations) =>
      conversationService.saveAssistantMessage(
        conversationId,
        userId,
        agentId,
        text,
        metrics,
        citations ? { citations } : undefined
      ),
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
    citations?: RetrievalCitation[]
  ) => Promise<{ id: string; content: string; createdAt: Date } | null>;
}

async function runTextStream({
  agentId,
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
  const retrieval = lastUser
    ? await retrievalService.hybridRetrieve(agentId, lastUser.content)
    : null;

  let citations: RetrievalCitation[] = [];

  if (retrieval && !prefix) {
    citations = retrieval.citations;
    send({
      type: "retrieval_context",
      citations,
      chunkCount: retrieval.chunks.length,
    });
  }

  const baseSystem = buildAgentSystemPrompt(agent);
  let system = prefix
    ? `${baseSystem}\n\nContinue your previous response exactly from where it stopped. Do not repeat what was already written:\n"""${prefix}"""`
    : baseSystem;

  if (retrieval && !prefix) {
    system = buildRagSystemPrompt(baseSystem, retrieval.contextBlock);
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
    temperature: agent.temperature,
    abortSignal: signal,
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
        citations.length > 0 ? citations : undefined
      );
      if (!saved) return;
      send({
        type: "done",
        assistantMessage: {
          id: saved.id,
          role: "ASSISTANT",
          content: saved.content,
          createdAt: saved.createdAt.toISOString(),
          metadata: citations.length > 0 ? { citations } : null,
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
