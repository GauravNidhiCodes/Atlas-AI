import type { MemoryContextItem } from "./types";
import { MEMORY_CATEGORY_LABELS } from "./constants";

export function buildMemoryContextBlock(memories: MemoryContextItem[]): string {
  if (memories.length === 0) return "";

  return memories
    .map((m, i) => {
      const label = MEMORY_CATEGORY_LABELS[m.category] ?? m.category;
      const pin = m.isPinned ? " [pinned]" : "";
      return `[M${i + 1}] (${label}${pin}) ${m.content}`;
    })
    .join("\n");
}

export function buildChatSystemPrompt(
  baseSystem: string,
  memoryBlock: string | null,
  ragBlock: string | null
): string {
  let prompt = baseSystem;

  if (memoryBlock) {
    prompt += `

## User Memory
The following are important facts learned about this user from past conversations. Use them naturally to personalize responses. Do not mention "memory" or "stored facts" explicitly. Do not repeat all facts — only use what is relevant to the current message.

${memoryBlock}`;
  }

  if (ragBlock) {
    prompt += `

## Knowledge Base Context
Use the following retrieved document excerpts to answer the user's question. Cite sources inline using [1], [2], etc. matching the source numbers below. If the context doesn't contain relevant information, say so clearly rather than inventing facts.

${ragBlock}

Always include source citations like [1] when using retrieved information.`;
  }

  return prompt;
}
