import "./openai";
export {
  createProvider,
  getProvider,
  getProviderForModel,
  listProviders,
  registerProviderFactory,
} from "./registry";
export type {
  AIProvider,
  AIProviderConfig,
  AIProviderName,
  ChatMessage,
  ChatCompletionOptions,
  ChatCompletionResult,
  StreamChunk,
} from "./types";

/** @deprecated Use getProvider() */
export function getDefaultProvider() {
  const { getProvider } = require("./registry") as typeof import("./registry");
  const provider = getProvider("openai");
  if (!provider) throw new Error("OpenAI provider is not configured");
  return provider;
}

/** @deprecated Use registerProviderFactory() */
export function registerProvider() {
  // no-op — use registerProviderFactory
}
