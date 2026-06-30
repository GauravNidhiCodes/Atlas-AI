/**
 * AI Provider abstraction — architecture layer.
 * Implementations (OpenAI, Anthropic, Gemini) plug in via registerProvider().
 * Provider calls are NOT invoked by services in Phase 2; the chat route
 * delegates to the agent-loop which may use providers when configured.
 */

export type AIProviderName = "openai" | "anthropic" | "google";

export interface ChatMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  name?: string;
  toolCallId?: string;
}

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export interface ChatCompletionOptions {
  model: string;
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
  tools?: ToolDefinition[];
  stream?: boolean;
}

export interface ChatCompletionResult {
  content: string;
  toolCalls?: Array<{
    id: string;
    name: string;
    arguments: Record<string, unknown>;
  }>;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  latencyMs: number;
}

export interface StreamChunk {
  type: "content" | "tool_call" | "done";
  content?: string;
  toolCall?: { id: string; name: string; arguments: string };
  usage?: ChatCompletionResult["usage"];
}

export interface AIProvider {
  readonly name: AIProviderName;
  readonly isConfigured: boolean;
  chat(options: ChatCompletionOptions): Promise<ChatCompletionResult>;
  chatStream(
    options: ChatCompletionOptions
  ): AsyncGenerator<StreamChunk, void, unknown>;
}

export interface AIProviderConfig {
  apiKey: string;
  baseUrl?: string;
}

export interface AIProviderFactory {
  create(config: AIProviderConfig): AIProvider;
}
