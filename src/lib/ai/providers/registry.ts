import type {
  AIProvider,
  AIProviderConfig,
  AIProviderFactory,
  AIProviderName,
  ChatCompletionOptions,
  ChatCompletionResult,
  StreamChunk,
} from "./types";

/** Stub — implement when Anthropic integration is added */
class AnthropicProvider implements AIProvider {
  readonly name = "anthropic" as const;
  readonly isConfigured = false;

  async chat(_options: ChatCompletionOptions): Promise<ChatCompletionResult> {
    throw new Error("Anthropic provider is not yet configured");
  }

  async *chatStream(_options: ChatCompletionOptions): AsyncGenerator<StreamChunk> {
    throw new Error("Anthropic provider is not yet configured");
  }
}

/** Stub — implement when Google Gemini integration is added */
class GoogleProvider implements AIProvider {
  readonly name = "google" as const;
  readonly isConfigured = false;

  async chat(_options: ChatCompletionOptions): Promise<ChatCompletionResult> {
    throw new Error("Google provider is not yet configured");
  }

  async *chatStream(_options: ChatCompletionOptions): AsyncGenerator<StreamChunk> {
    throw new Error("Google provider is not yet configured");
  }
}

const providerRegistry = new Map<AIProviderName, AIProviderFactory>();

export function registerProviderFactory(
  name: AIProviderName,
  factory: AIProviderFactory
): void {
  providerRegistry.set(name, factory);
}

export function createProvider(
  name: AIProviderName,
  config: AIProviderConfig
): AIProvider {
  const factory = providerRegistry.get(name);
  if (!factory) {
    throw new Error(`AI provider "${name}" is not registered`);
  }
  return factory.create(config);
}

export function getProviderForModel(model: string): AIProviderName {
  if (model.startsWith("claude")) return "anthropic";
  if (model.startsWith("gemini")) return "google";
  return "openai";
}

export function getProvider(name?: AIProviderName): AIProvider | null {
  const providerName = name ?? "openai";

  if (providerName === "anthropic") return new AnthropicProvider();
  if (providerName === "google") return new GoogleProvider();

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey === "sk-...") return null;

  const factory = providerRegistry.get("openai");
  if (!factory) return null;

  return factory.create({ apiKey });
}

export function listProviders(): Array<{ name: AIProviderName; configured: boolean }> {
  return [
    { name: "openai", configured: Boolean(process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY !== "sk-...") },
    { name: "anthropic", configured: false },
    { name: "google", configured: false },
  ];
}

export type { AIProvider, AIProviderConfig, AIProviderName } from "./types";
