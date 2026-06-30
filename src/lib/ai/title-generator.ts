import { generateText } from "ai";
import { getChatModel } from "@/lib/ai/chat-model";
import { logger } from "@/lib/logging/logger";

export async function generateConversationTitle(
  userMessage: string,
  agentModel: string
): Promise<string> {
  try {
    const { text } = await generateText({
      model: getChatModel(agentModel),
      prompt: `Generate a short conversation title (max 6 words, no quotes) for a chat that starts with this user message:\n\n"${userMessage.slice(0, 500)}"`,
      maxOutputTokens: 24,
      temperature: 0.3,
    });

    const title = text.trim().replace(/^["']|["']$/g, "").slice(0, 200);
    return title.length > 0 ? title : fallbackTitle(userMessage);
  } catch (error) {
    logger.warn("Failed to generate conversation title", { error });
    return fallbackTitle(userMessage);
  }
}

function fallbackTitle(content: string): string {
  const trimmed = content.trim().slice(0, 60);
  return trimmed.length > 0 ? trimmed : "New conversation";
}
