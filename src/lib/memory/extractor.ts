import { generateObject } from "ai";
import { z } from "zod";
import { getChatModel } from "@/lib/ai/chat-model";
import { logger } from "@/lib/logging/logger";
import { MEMORY_CATEGORIES } from "./constants";
import type { ExtractedMemoryFact } from "./types";

const extractionSchema = z.object({
  memories: z.array(
    z.object({
      content: z
        .string()
        .describe("A concise, standalone fact about the user worth remembering long-term"),
      category: z.enum(MEMORY_CATEGORIES),
      importance: z
        .number()
        .min(0)
        .max(1)
        .describe("0.3 = minor, 0.5 = moderate, 0.8+ = important"),
    })
  ),
});

export async function extractMemoriesFromTurn(
  userMessage: string,
  assistantMessage: string,
  agentModel: string
): Promise<ExtractedMemoryFact[]> {
  try {
    const { object } = await generateObject({
      model: getChatModel(agentModel),
      schema: extractionSchema,
      prompt: `Analyze this conversation turn and extract ONLY meaningful long-term facts about the user worth remembering across future conversations.

Rules:
- Store preferences, personal details, project info, technical choices, and goals
- Ignore greetings, small talk, temporary context, and one-off questions
- Each memory must be a single concise sentence in third person ("User prefers...", "User's project is...")
- Return an empty array if nothing worth remembering
- Do not duplicate obvious generic facts

User message:
"""${userMessage.slice(0, 2000)}"""

Assistant response:
"""${assistantMessage.slice(0, 2000)}"""`,
      temperature: 0.2,
    });

    return object.memories.filter((m) => m.content.trim().length >= 8);
  } catch (error) {
    logger.warn("Memory extraction failed", { error });
    return [];
  }
}
