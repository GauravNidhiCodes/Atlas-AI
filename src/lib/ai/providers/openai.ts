import OpenAI from "openai";
import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";
import type {
  AIProvider,
  AIProviderConfig,
  AIProviderFactory,
  ChatCompletionOptions,
  ChatCompletionResult,
  StreamChunk,
  ChatMessage,
} from "./types";
import { registerProviderFactory } from "./registry";

function toOpenAIMessage(message: ChatMessage): ChatCompletionMessageParam {
  if (message.role === "tool") {
    return {
      role: "tool",
      content: message.content,
      tool_call_id: message.toolCallId ?? "",
    };
  }
  if (message.role === "assistant") {
    return {
      role: "assistant",
      content: message.content,
      ...(message.name && { name: message.name }),
    };
  }
  if (message.role === "system") {
    return { role: "system", content: message.content };
  }
  return { role: "user", content: message.content };
}

class OpenAIProvider implements AIProvider {
  readonly name = "openai" as const;
  readonly isConfigured: boolean;
  private client: OpenAI;

  constructor(config: AIProviderConfig) {
    this.client = new OpenAI({ apiKey: config.apiKey, baseURL: config.baseUrl });
    this.isConfigured = Boolean(config.apiKey && config.apiKey !== "sk-...");
  }

  async chat(options: ChatCompletionOptions): Promise<ChatCompletionResult> {
    const start = Date.now();
    const response = await this.client.chat.completions.create({
      model: options.model,
      messages: options.messages.map(toOpenAIMessage),
      temperature: options.temperature,
      max_tokens: options.maxTokens,
      tools: options.tools?.map((t) => ({
        type: "function" as const,
        function: { name: t.name, description: t.description, parameters: t.parameters },
      })),
    });

    const choice = response.choices[0];
    const toolCalls = choice.message.tool_calls
      ?.filter((tc): tc is OpenAI.Chat.Completions.ChatCompletionMessageFunctionToolCall =>
        tc.type === "function"
      )
      .map((tc) => ({
        id: tc.id,
        name: tc.function.name,
        arguments: JSON.parse(tc.function.arguments) as Record<string, unknown>,
      }));

    return {
      content: choice.message.content ?? "",
      toolCalls,
      usage: response.usage
        ? {
            promptTokens: response.usage.prompt_tokens,
            completionTokens: response.usage.completion_tokens,
            totalTokens: response.usage.total_tokens,
          }
        : undefined,
      latencyMs: Date.now() - start,
    };
  }

  async *chatStream(
    options: ChatCompletionOptions
  ): AsyncGenerator<StreamChunk, void, unknown> {
    const stream = await this.client.chat.completions.create({
      model: options.model,
      messages: options.messages.map(toOpenAIMessage),
      temperature: options.temperature,
      max_tokens: options.maxTokens,
      stream: true,
    });

    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta;
      if (delta?.content) yield { type: "content", content: delta.content };
    }
    yield { type: "done" };
  }
}

const openaiFactory: AIProviderFactory = {
  create: (config) => new OpenAIProvider(config),
};

registerProviderFactory("openai", openaiFactory);

export { OpenAIProvider };
