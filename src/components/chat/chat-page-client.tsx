"use client";

import { ChatInterface } from "@/components/chat/chat-interface";
import type { ChatAgent } from "@/lib/chat/types";

interface ChatPageClientProps {
  agent: ChatAgent;
  initialConversationId?: string;
}

export function ChatPageClient({
  agent,
  initialConversationId,
}: ChatPageClientProps) {
  return (
    <ChatInterface agent={agent} initialConversationId={initialConversationId} />
  );
}
