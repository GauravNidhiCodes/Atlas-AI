"use client";

import { useRef, useState } from "react";
import { AgentTabs } from "@/components/layout/agent-tabs";
import { ChatSidebar } from "@/components/sidebar/chat-sidebar";
import { VirtualizedMessageList } from "@/components/messages/virtualized-message-list";
import {
  ChatComposer,
  type ChatComposerHandle,
} from "@/components/input/chat-composer";
import { ChatScrollArea } from "@/components/chat/chat-scroll-area";
import { ChatErrorBanner } from "@/components/chat/chat-error-banner";
import { RetrievalContextBanner } from "@/components/messages/message-citations";
import { MemoryContextBanner } from "@/components/memory/memory-manager";
import { ToolStatusBanner } from "@/components/tools/tools-manager";
import { useChat } from "@/hooks/use-chat";
import { useChatKeyboard } from "@/hooks/use-chat-keyboard";
import type { ChatAgent } from "@/lib/chat/types";

interface ChatInterfaceProps {
  agent: ChatAgent;
  initialConversationId?: string;
}

export function ChatInterface({
  agent,
  initialConversationId,
}: ChatInterfaceProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<ChatComposerHandle>(null);

  const {
    conversations,
    conversationId,
    messages,
    streamingContent,
    searchQuery,
    setSearchQuery,
    isLoadingConversations,
    isLoadingMessages,
    isGenerating,
    error,
    canRegenerate,
    canContinue,
    selectConversation,
    newChat,
    sendMessage,
    stopGeneration,
    regenerate,
    continueGenerating,
    editMessage,
    reactToMessage,
    renameConversation,
    pinConversation,
    deleteConversation,
    exportConversation,
    retry,
    dismissError,
    hasRetry,
    retrievalContext,
    memoryContextCount,
    toolStatus,
  } = useChat({ agent, initialConversationId });

  useChatKeyboard({
    onNewChat: newChat,
    onFocusComposer: () => composerRef.current?.focus(),
    onToggleSidebar: () => setSidebarOpen((open) => !open),
    onEscape: () => setSidebarOpen(false),
    disabled: isGenerating,
  });

  const handleContinue = () => {
    const last = messages[messages.length - 1];
    if (last?.role === "ASSISTANT" && last.metadata?.incomplete) {
      continueGenerating(last.id);
    }
  };

  return (
    <div className="relative flex h-full min-h-0 flex-1">
      <ChatSidebar
        agent={agent}
        conversations={conversations}
        activeConversationId={conversationId}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        isLoading={isLoadingConversations}
        isOpen={sidebarOpen}
        onToggle={() => setSidebarOpen((open) => !open)}
        onNewChat={() => {
          newChat();
          setSidebarOpen(false);
        }}
        onSelectConversation={(id) => {
          selectConversation(id);
          setSidebarOpen(false);
        }}
        onRenameConversation={renameConversation}
        onPinConversation={pinConversation}
        onDeleteConversation={deleteConversation}
        onExportConversation={exportConversation}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <AgentTabs agentId={agent.id} />

        {toolStatus && isGenerating && (
          <ToolStatusBanner message={toolStatus.message} toolName={toolStatus.toolName} />
        )}

        {memoryContextCount > 0 && isGenerating && (
          <MemoryContextBanner count={memoryContextCount} />
        )}

        {retrievalContext && isGenerating && (
          <RetrievalContextBanner
            citations={retrievalContext.citations}
            chunkCount={retrievalContext.chunkCount}
          />
        )}

        {error && (
          <ChatErrorBanner
            message={error}
            onRetry={hasRetry ? retry : undefined}
            onDismiss={dismissError}
          />
        )}

        <ChatScrollArea
          ref={scrollRef}
          deps={[messages, streamingContent, isGenerating, isLoadingMessages]}
        >
          <VirtualizedMessageList
            messages={messages}
            streamingContent={streamingContent}
            isGenerating={isGenerating}
            isLoading={isLoadingMessages}
            agentColor={agent.color}
            agentName={agent.name}
            scrollParentRef={scrollRef}
            onSuggestionClick={sendMessage}
            onEditMessage={editMessage}
            onReactToMessage={reactToMessage}
            onContinueMessage={continueGenerating}
          />
        </ChatScrollArea>

        <ChatComposer
          ref={composerRef}
          onSend={sendMessage}
          onStop={stopGeneration}
          onRegenerate={regenerate}
          onContinue={handleContinue}
          isGenerating={isGenerating}
          canRegenerate={canRegenerate}
          canContinue={canContinue}
          placeholder={`Message ${agent.name}...`}
        />
      </div>
    </div>
  );
}
