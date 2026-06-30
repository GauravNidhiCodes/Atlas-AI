"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { MessageItem } from "./message-item";
import { TypingIndicator } from "./typing-indicator";
import { MessageListSkeleton } from "./message-skeleton";
import type { ChatMessage } from "@/lib/chat/types";

interface MessageListProps {
  messages: ChatMessage[];
  streamingContent: string | null;
  isGenerating: boolean;
  isLoading: boolean;
  agentColor: string;
  agentName: string;
}

export function MessageList({
  messages,
  streamingContent,
  isGenerating,
  isLoading,
  agentColor,
  agentName,
}: MessageListProps) {
  if (isLoading) {
    return <MessageListSkeleton />;
  }

  if (
    messages.length === 0 &&
    !streamingContent &&
    !isGenerating
  ) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-4 text-center">
        <div
          className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg text-xl font-semibold"
          style={{ backgroundColor: `${agentColor}20`, color: agentColor }}
        >
          {agentName.charAt(0)}
        </div>
        <p className="text-sm font-medium">Start a conversation</p>
        <p className="mt-1 max-w-sm text-xs text-muted-foreground">
          Send a message to begin chatting with {agentName}.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {messages.map((message) => (
        <MessageItem key={message.id} message={message} agentColor={agentColor} />
      ))}

      {isGenerating && !streamingContent && <TypingIndicator />}

      {streamingContent !== null && streamingContent.length > 0 && (
        <MessageItem
          message={{
            id: "streaming",
            role: "ASSISTANT",
            content: streamingContent,
            createdAt: new Date().toISOString(),
          }}
          agentColor={agentColor}
          isStreaming
        />
      )}
    </div>
  );
}
