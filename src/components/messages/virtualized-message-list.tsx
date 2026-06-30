"use client";

import { useRef } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { MessageItem } from "./message-item";
import { TypingIndicator } from "./typing-indicator";
import { MessageListSkeleton } from "./message-skeleton";
import { ChatEmptyState } from "@/components/chat/chat-empty-state";
import type { ChatMessage, MessageReaction } from "@/lib/chat/types";

interface VirtualizedMessageListProps {
  messages: ChatMessage[];
  streamingContent: string | null;
  isGenerating: boolean;
  isLoading: boolean;
  agentColor: string;
  agentName: string;
  scrollParentRef: React.RefObject<HTMLDivElement | null>;
  onSuggestionClick: (text: string) => void;
  onEditMessage?: (messageId: string, content: string) => void;
  onReactToMessage?: (messageId: string, reaction: MessageReaction) => void;
  onContinueMessage?: (messageId: string) => void;
}

const ESTIMATED_ROW = 120;

export function VirtualizedMessageList({
  messages,
  streamingContent,
  isGenerating,
  isLoading,
  agentColor,
  agentName,
  scrollParentRef,
  onSuggestionClick,
  onEditMessage,
  onReactToMessage,
  onContinueMessage,
}: VirtualizedMessageListProps) {
  const listRef = useRef<HTMLDivElement>(null);

  const virtualizer = useVirtualizer({
    count: messages.length,
    getScrollElement: () => scrollParentRef.current,
    estimateSize: () => ESTIMATED_ROW,
    overscan: 8,
  });

  if (isLoading) {
    return <MessageListSkeleton />;
  }

  if (messages.length === 0 && !streamingContent && !isGenerating) {
    return (
      <ChatEmptyState
        agentName={agentName}
        agentColor={agentColor}
        onSuggestionClick={onSuggestionClick}
      />
    );
  }

  const useVirtualization = messages.length > 30;

  if (!useVirtualization) {
    return (
      <div className="space-y-6" role="log" aria-live="polite" aria-relevant="additions">
        {messages.map((message) => (
          <MessageItem
            key={message.id}
            message={message}
            agentColor={agentColor}
            onEdit={onEditMessage}
            onReact={onReactToMessage}
            onContinue={onContinueMessage}
          />
        ))}
        {isGenerating && !streamingContent && <TypingIndicator />}
        {isGenerating && streamingContent !== null && (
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

  return (
    <div ref={listRef} role="log" aria-live="polite" aria-relevant="additions">
      <div
        style={{
          height: `${virtualizer.getTotalSize()}px`,
          width: "100%",
          position: "relative",
        }}
      >
        {virtualizer.getVirtualItems().map((virtualRow) => {
          const message = messages[virtualRow.index];
          return (
            <div
              key={message.id}
              data-index={virtualRow.index}
              ref={virtualizer.measureElement}
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                width: "100%",
                transform: `translateY(${virtualRow.start}px)`,
              }}
              className="pb-6"
            >
              <MessageItem
                message={message}
                agentColor={agentColor}
                onEdit={onEditMessage}
                onReact={onReactToMessage}
                onContinue={onContinueMessage}
              />
            </div>
          );
        })}
      </div>

      {isGenerating && !streamingContent && (
        <div className="pb-6">
          <TypingIndicator />
        </div>
      )}

      {streamingContent !== null && isGenerating && (
        <div className="pb-6">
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
        </div>
      )}
    </div>
  );
}
