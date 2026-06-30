import type { ModelMessage } from "ai";
import type { MessageRole } from "@prisma/client";

interface HistoryMessage {
  role: MessageRole;
  content: string;
}

export function toModelMessages(messages: HistoryMessage[]): ModelMessage[] {
  return messages
    .filter((m) => m.role === "USER" || m.role === "ASSISTANT")
    .map((m) => ({
      role: m.role === "USER" ? ("user" as const) : ("assistant" as const),
      content: m.content,
    }));
}
