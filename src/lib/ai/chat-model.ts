import { openai } from "@ai-sdk/openai";
import type { LanguageModel } from "ai";
const SUPPORTED_MODELS = new Set([
  "gpt-4.1",
  "gpt-4.1-mini",
  "gpt-4.1-nano",
  "gpt-4o",
  "gpt-4o-mini",
  "gpt-4-turbo",
]);

export function resolveChatModelId(agentModel: string): string {
  const envDefault = process.env.OPENAI_MODEL?.trim();
  const candidate = agentModel?.trim() || envDefault || "gpt-4o";

  if (SUPPORTED_MODELS.has(candidate)) {
    return candidate;
  }

  if (envDefault && SUPPORTED_MODELS.has(envDefault)) {
    return envDefault;
  }

  return "gpt-4o";
}

export function getChatModel(agentModel: string): LanguageModel {
  const modelId = resolveChatModelId(agentModel);
  return openai(modelId);
}

export function buildAgentSystemPrompt(agent: {
  name: string;
  systemPrompt: string;
  personality: string;
  goal: string;
  description: string;
}): string {
  if (agent.systemPrompt.trim()) {
    return agent.systemPrompt.trim();
  }

  const parts = [
    `You are ${agent.name}, a helpful AI assistant.`,
    agent.description && `About you: ${agent.description}`,
    agent.goal && `Your goal: ${agent.goal}`,
    agent.personality && `Personality: ${agent.personality}`,
  ].filter(Boolean);

  return parts.join("\n\n");
}
