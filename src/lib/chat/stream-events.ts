import type { ChatMessage } from "./types";
import type { RetrievalCitation } from "@/lib/knowledge/types";
import type { MemoryContextItem } from "@/lib/memory/types";

export type ToolStreamPhase =
  | "selecting"
  | "running"
  | "processing"
  | "generating";

export type ChatStreamEvent =
  | { type: "user_message"; userMessage: ChatMessage }
  | { type: "stream_start"; prefix?: string }
  | { type: "memory_context"; memories: MemoryContextItem[]; count: number }
  | { type: "retrieval_context"; citations: RetrievalCitation[]; chunkCount: number }
  | {
      type: "tool_status";
      phase: ToolStreamPhase;
      toolName?: string;
      message: string;
    }
  | {
      type: "tool_result";
      toolName: string;
      input: unknown;
      output: unknown;
      durationMs: number;
      success: boolean;
    }
  | { type: "text"; delta: string }
  | { type: "done"; assistantMessage: ChatMessage }
  | { type: "aborted"; partial: string }
  | { type: "error"; message: string; retryable?: boolean };

export function chatStreamHeaders(): HeadersInit {
  return {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
  };
}

export function createChatEventStreamWithSignal(
  requestSignal: AbortSignal,
  handler: (
    send: (event: ChatStreamEvent) => void,
    signal: AbortSignal
  ) => Promise<void>
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();

  return new ReadableStream({
    async start(controller) {
      const send = (event: ChatStreamEvent) => {
        if (requestSignal.aborted) return;
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify(event)}\n\n`)
        );
      };

      try {
        await handler(send, requestSignal);
      } catch (error) {
        if (!requestSignal.aborted) {
          send({
            type: "error",
            message:
              error instanceof Error
                ? error.message
                : "Something went wrong while generating a response",
            retryable: true,
          });
        }
      } finally {
        controller.close();
      }
    },
  });
}

export async function* parseChatStream(
  body: ReadableStream<Uint8Array> | null
): AsyncGenerator<ChatStreamEvent> {
  if (!body) {
    throw new Error("No response body");
  }

  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      try {
        yield JSON.parse(line.slice(6)) as ChatStreamEvent;
      } catch {
        // Skip malformed SSE payloads
      }
    }
  }
}
