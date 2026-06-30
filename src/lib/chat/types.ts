export type MessageRole = "USER" | "ASSISTANT" | "SYSTEM";

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  createdAt: string;
  metadata?: Record<string, unknown> | null;
}

export interface ConversationSummary {
  id: string;
  title: string;
  updatedAt: string;
  createdAt: string;
  pinnedAt?: string | null;
  _count?: { messages: number };
}

export type MessageReaction = "up" | "down" | null;

export interface ConversationDetail extends ConversationSummary {
  messages: ChatMessage[];
}

export interface ChatAgent {
  id: string;
  name: string;
  description: string;
  color: string;
  icon: string;
  model: string;
}

export interface SendMessageResult {
  userMessage: ChatMessage;
  assistantMessage: ChatMessage;
}

export interface ApiEnvelope<T> {
  success: boolean;
  data?: T;
  error?: { code: string; message: string };
}

export const MAX_MESSAGE_LENGTH = 32000;
