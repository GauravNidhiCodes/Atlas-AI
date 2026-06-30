import type {
  ApiEnvelope,
  ChatMessage,
  ConversationDetail,
  ConversationSummary,
} from "./types";
import { parseChatStream, type ChatStreamEvent } from "./stream-events";

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });

  const json = (await res.json()) as ApiEnvelope<T>;

  if (!res.ok || !json.success || !json.data) {
    throw new Error(json.error?.message ?? "Request failed");
  }

  return json.data;
}

export function listConversations(agentId: string, search?: string) {
  const params = search?.trim()
    ? `?search=${encodeURIComponent(search.trim())}`
    : "";
  return request<{ conversations: ConversationSummary[] }>(
    `/api/agents/${agentId}/conversations${params}`
  );
}

export function createConversation(agentId: string, title?: string) {
  return request<ConversationSummary>(`/api/agents/${agentId}/conversations`, {
    method: "POST",
    body: JSON.stringify({ title }),
  });
}

export function getConversation(agentId: string, conversationId: string) {
  return request<ConversationDetail>(
    `/api/agents/${agentId}/conversations/${conversationId}`
  );
}

export function updateConversation(
  agentId: string,
  conversationId: string,
  data: { title?: string; pinned?: boolean }
) {
  return request<ConversationDetail>(
    `/api/agents/${agentId}/conversations/${conversationId}`,
    { method: "PATCH", body: JSON.stringify(data) }
  );
}

export function deleteConversation(agentId: string, conversationId: string) {
  return request<{ deleted: boolean }>(
    `/api/agents/${agentId}/conversations/${conversationId}`,
    { method: "DELETE" }
  );
}

export function updateMessage(
  agentId: string,
  conversationId: string,
  messageId: string,
  content: string
) {
  return request<{ message: ChatMessage }>(
    `/api/agents/${agentId}/conversations/${conversationId}/messages/${messageId}`,
    { method: "PATCH", body: JSON.stringify({ content }) }
  );
}

export function setMessageReaction(
  agentId: string,
  conversationId: string,
  messageId: string,
  reaction: "up" | "down" | null
) {
  return request<{ message: ChatMessage }>(
    `/api/agents/${agentId}/conversations/${conversationId}/messages/${messageId}/reactions`,
    { method: "POST", body: JSON.stringify({ reaction }) }
  );
}

export function saveIncompleteMessage(
  agentId: string,
  conversationId: string,
  content: string
) {
  return request<{ message: ChatMessage }>(
    `/api/agents/${agentId}/conversations/${conversationId}/messages/incomplete`,
    { method: "POST", body: JSON.stringify({ content }) }
  );
}

export interface StreamChatHandlers {
  onUserMessage?: (message: ChatMessage) => void;
  onStreamStart?: (prefix?: string) => void;
  onRetrievalContext?: (citations: import("@/lib/knowledge/types").RetrievalCitation[], chunkCount: number) => void;
  onMemoryContext?: (memories: import("@/lib/memory/types").MemoryContextItem[], count: number) => void;
  onToolStatus?: (phase: string, message: string, toolName?: string) => void;
  onToolResult?: (
    toolName: string,
    input: unknown,
    output: unknown,
    durationMs: number,
    success: boolean
  ) => void;
  onTextDelta?: (delta: string, fullText: string) => void;
  onDone?: (message: ChatMessage) => void;
  onAborted?: (partial: string) => void;
  onError?: (message: string) => void;
}

export async function streamMessage(
  agentId: string,
  conversationId: string,
  content: string,
  handlers: StreamChatHandlers,
  signal?: AbortSignal
): Promise<void> {
  const res = await fetch(
    `/api/agents/${agentId}/conversations/${conversationId}/messages`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content }),
      signal,
    }
  );

  if (!res.ok) {
    const json = (await res.json().catch(() => null)) as ApiEnvelope<unknown> | null;
    throw new Error(json?.error?.message ?? "Failed to send message");
  }

  await consumeStream(res, handlers, signal);
}

export async function streamRegenerate(
  agentId: string,
  conversationId: string,
  handlers: StreamChatHandlers,
  signal?: AbortSignal
): Promise<void> {
  const res = await fetch(
    `/api/agents/${agentId}/conversations/${conversationId}/regenerate`,
    {
      method: "POST",
      signal,
    }
  );

  if (!res.ok) {
    const json = (await res.json().catch(() => null)) as ApiEnvelope<unknown> | null;
    throw new Error(json?.error?.message ?? "Failed to regenerate response");
  }

  await consumeStream(res, handlers, signal);
}

export async function streamGenerate(
  agentId: string,
  conversationId: string,
  handlers: StreamChatHandlers,
  signal?: AbortSignal
): Promise<void> {
  const res = await fetch(
    `/api/agents/${agentId}/conversations/${conversationId}/generate`,
    {
      method: "POST",
      signal,
    }
  );

  if (!res.ok) {
    const json = (await res.json().catch(() => null)) as ApiEnvelope<unknown> | null;
    throw new Error(json?.error?.message ?? "Failed to generate response");
  }

  await consumeStream(res, handlers, signal);
}

export async function streamContinue(
  agentId: string,
  conversationId: string,
  messageId: string,
  handlers: StreamChatHandlers,
  signal?: AbortSignal
): Promise<void> {
  const res = await fetch(
    `/api/agents/${agentId}/conversations/${conversationId}/continue`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messageId }),
      signal,
    }
  );

  if (!res.ok) {
    const json = (await res.json().catch(() => null)) as ApiEnvelope<unknown> | null;
    throw new Error(json?.error?.message ?? "Failed to continue generation");
  }

  await consumeStream(res, handlers, signal);
}

async function consumeStream(
  res: Response,
  handlers: StreamChatHandlers,
  signal?: AbortSignal
): Promise<void> {
  let fullText = "";

  for await (const event of parseChatStream(res.body)) {
    if (signal?.aborted) break;
    dispatchStreamEvent(event, handlers, fullText, (next) => {
      fullText = next;
    });
  }
}

function dispatchStreamEvent(
  event: ChatStreamEvent,
  handlers: StreamChatHandlers,
  fullText: string,
  setFullText: (next: string) => void
) {
  switch (event.type) {
    case "user_message":
      handlers.onUserMessage?.(event.userMessage);
      break;
    case "stream_start":
      handlers.onStreamStart?.(event.prefix);
      break;
    case "memory_context":
      handlers.onMemoryContext?.(event.memories, event.count);
      break;
    case "tool_status":
      handlers.onToolStatus?.(event.phase, event.message, event.toolName);
      break;
    case "tool_result":
      handlers.onToolResult?.(
        event.toolName,
        event.input,
        event.output,
        event.durationMs,
        event.success
      );
      break;
    case "retrieval_context":
      handlers.onRetrievalContext?.(event.citations, event.chunkCount);
      break;
    case "text": {
      const next = fullText + event.delta;
      setFullText(next);
      handlers.onTextDelta?.(event.delta, next);
      break;
    }
    case "done":
      handlers.onDone?.(event.assistantMessage);
      break;
    case "aborted":
      handlers.onAborted?.(event.partial);
      break;
    case "error":
      handlers.onError?.(event.message);
      break;
  }
}

export function serializeConversation(conversation: {
  id: string;
  title: string;
  createdAt: Date | string;
  updatedAt: Date | string;
  pinnedAt?: Date | string | null;
  _count?: { messages: number };
}): ConversationSummary {
  return {
    id: conversation.id,
    title: conversation.title,
    createdAt:
      typeof conversation.createdAt === "string"
        ? conversation.createdAt
        : conversation.createdAt.toISOString(),
    updatedAt:
      typeof conversation.updatedAt === "string"
        ? conversation.updatedAt
        : conversation.updatedAt.toISOString(),
    pinnedAt: conversation.pinnedAt
      ? typeof conversation.pinnedAt === "string"
        ? conversation.pinnedAt
        : conversation.pinnedAt.toISOString()
      : null,
    _count: conversation._count,
  };
}

export function serializeMessage(message: {
  id: string;
  role: string;
  content: string;
  createdAt: Date | string;
  metadata?: unknown;
}): ChatMessage {
  return {
    id: message.id,
    role: message.role as ChatMessage["role"],
    content: message.content,
    createdAt:
      typeof message.createdAt === "string"
        ? message.createdAt
        : message.createdAt.toISOString(),
    metadata:
      message.metadata && typeof message.metadata === "object"
        ? (message.metadata as Record<string, unknown>)
        : null,
  };
}
