"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import * as chatApi from "@/lib/chat/api";
import { conversationToMarkdown, downloadMarkdown } from "@/lib/chat/export";
import type {
  ChatAgent,
  ChatMessage,
  ConversationSummary,
  MessageReaction,
} from "@/lib/chat/types";
import type { RetrievalCitation } from "@/lib/knowledge/types";

interface UseChatOptions {
  agent: ChatAgent;
  initialConversationId?: string;
}

type RetryAction =
  | { type: "send"; content: string }
  | { type: "regenerate" }
  | { type: "continue"; messageId: string };

export function useChat({ agent, initialConversationId }: UseChatOptions) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const abortRef = useRef<AbortController | null>(null);
  const conversationIdRef = useRef<string | null>(initialConversationId ?? null);

  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(
    initialConversationId ?? null
  );
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [streamingContent, setStreamingContent] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoadingConversations, setIsLoadingConversations] = useState(true);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryAction, setRetryAction] = useState<RetryAction | null>(null);
  const [retrievalContext, setRetrievalContext] = useState<{
    citations: RetrievalCitation[];
    chunkCount: number;
  } | null>(null);
  const [memoryContextCount, setMemoryContextCount] = useState(0);
  const [toolStatus, setToolStatus] = useState<{
    message: string;
    toolName?: string;
  } | null>(null);

  useEffect(() => {
    conversationIdRef.current = conversationId;
  }, [conversationId]);

  const setConversationInUrl = useCallback(
    (id: string | null) => {
      const params = new URLSearchParams(searchParams.toString());
      if (id) params.set("c", id);
      else params.delete("c");
      const query = params.toString();
      router.replace(
        query ? `/agents/${agent.id}?${query}` : `/agents/${agent.id}`,
        { scroll: false }
      );
    },
    [agent.id, router, searchParams]
  );

  const refreshConversations = useCallback(async () => {
    try {
      const { conversations: list } = await chatApi.listConversations(
        agent.id,
        searchQuery
      );
      setConversations(list);
    } catch {
      setError("Failed to load conversations");
    } finally {
      setIsLoadingConversations(false);
    }
  }, [agent.id, searchQuery]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsLoadingConversations(true);
      refreshConversations();
    }, searchQuery ? 250 : 0);
    return () => clearTimeout(timer);
  }, [refreshConversations, searchQuery]);

  const loadConversation = useCallback(
    async (id: string) => {
      setIsLoadingMessages(true);
      setError(null);
      setRetryAction(null);
      try {
        const conversation = await chatApi.getConversation(agent.id, id);
        setConversationId(id);
        setMessages(conversation.messages.map(chatApi.serializeMessage));
        setStreamingContent(null);
      } catch {
        setError("Failed to load conversation");
      } finally {
        setIsLoadingMessages(false);
      }
    },
    [agent.id]
  );

  useEffect(() => {
    if (initialConversationId) loadConversation(initialConversationId);
  }, [initialConversationId, loadConversation]);

  const selectConversation = useCallback(
    async (id: string) => {
      if (id === conversationId) return;
      abortRef.current?.abort();
      setIsGenerating(false);
      setStreamingContent(null);
      setRetryAction(null);
      setConversationInUrl(id);
      await loadConversation(id);
    },
    [conversationId, loadConversation, setConversationInUrl]
  );

  const newChat = useCallback(async () => {
    abortRef.current?.abort();
    setIsGenerating(false);
    setStreamingContent(null);
    setError(null);
    setRetryAction(null);
    try {
      const conversation = await chatApi.createConversation(agent.id);
      setConversations((prev) => [conversation, ...prev]);
      setConversationId(conversation.id);
      setMessages([]);
      setConversationInUrl(conversation.id);
    } catch {
      setError("Failed to create conversation");
    }
  }, [agent.id, setConversationInUrl]);

  const ensureConversation = useCallback(async (): Promise<string> => {
    if (conversationId) return conversationId;
    const conversation = await chatApi.createConversation(agent.id);
    setConversations((prev) => [conversation, ...prev]);
    setConversationId(conversation.id);
    setConversationInUrl(conversation.id);
    return conversation.id;
  }, [conversationId, agent.id, setConversationInUrl]);

  const runStream = useCallback(
    async (
      streamFn: (
        handlers: chatApi.StreamChatHandlers,
        signal: AbortSignal
      ) => Promise<void>,
      options?: { retry?: RetryAction; replaceMessageId?: string }
    ) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      let streamPrefix = "";
      let streamFailed = false;

      setIsGenerating(true);
      setStreamingContent("");
      setError(null);
      setRetryAction(null);
      setRetrievalContext(null);
      setMemoryContextCount(0);
      setToolStatus(null);

      if (options?.replaceMessageId) {
        setMessages((prev) =>
          prev.filter((m) => m.id !== options.replaceMessageId)
        );
      }

      try {
        await streamFn(
          {
            onUserMessage: (userMessage) => {
              setMessages((prev) =>
                prev.filter((m) => !m.id.startsWith("temp-")).concat(userMessage)
              );
            },
            onStreamStart: (prefix) => {
              streamPrefix = prefix ?? "";
              setStreamingContent(streamPrefix);
            },
            onRetrievalContext: (citations, chunkCount) => {
              setRetrievalContext({ citations, chunkCount });
            },
            onMemoryContext: (_memories, count) => {
              setMemoryContextCount(count);
            },
            onToolStatus: (_phase, message, toolName) => {
              setToolStatus({ message, toolName });
            },
            onToolResult: () => {
              setToolStatus({ message: "Processing result..." });
            },
            onTextDelta: (_delta, fullText) => {
              setStreamingContent(streamPrefix + fullText);
            },
            onDone: (assistantMessage) => {
              setMessages((prev) => [
                ...prev.filter(
                  (m) =>
                    !m.id.startsWith("stopped-") &&
                    m.id !== options?.replaceMessageId
                ),
                assistantMessage,
              ]);
              setStreamingContent(null);
            },
            onAborted: async (partial) => {
              const activeId = conversationIdRef.current;
              if (activeId && partial.trim()) {
                try {
                  const { message } = await chatApi.saveIncompleteMessage(
                    agent.id,
                    activeId,
                    partial
                  );
                  setMessages((prev) => [
                    ...prev.filter((m) => !m.id.startsWith("stopped-")),
                    message,
                  ]);
                } catch {
                  setMessages((prev) => [
                    ...prev.filter((m) => !m.id.startsWith("stopped-")),
                    {
                      id: `stopped-${Date.now()}`,
                      role: "ASSISTANT",
                      content: partial,
                      createdAt: new Date().toISOString(),
                      metadata: { incomplete: true },
                    },
                  ]);
                }
              }
              setStreamingContent(null);
            },
            onError: (message) => {
              streamFailed = true;
              setError(message);
              if (options?.retry) setRetryAction(options.retry);
            },
          },
          controller.signal
        );

        if (!controller.signal.aborted && !streamFailed) {
          await refreshConversations();
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        setError(
          err instanceof Error ? err.message : "Failed to generate response"
        );
        if (options?.retry) setRetryAction(options.retry);
      } finally {
        setIsGenerating(false);
        setStreamingContent(null);
        abortRef.current = null;
      }
    },
    [agent.id, refreshConversations]
  );

  const sendMessage = useCallback(
    async (content: string) => {
      if (isGenerating) return;
      setMessages((prev) => [
        ...prev,
        {
          id: `temp-${Date.now()}`,
          role: "USER",
          content,
          createdAt: new Date().toISOString(),
        },
      ]);
      try {
        const activeId = await ensureConversation();
        await runStream(
          (handlers, signal) =>
            chatApi.streamMessage(agent.id, activeId, content, handlers, signal),
          { retry: { type: "send", content } }
        );
      } catch {
        setMessages((prev) => prev.filter((m) => !m.id.startsWith("temp-")));
        setError("Failed to send message");
        setRetryAction({ type: "send", content });
      }
    },
    [agent.id, ensureConversation, isGenerating, runStream]
  );

  const regenerate = useCallback(async () => {
    if (!conversationId || isGenerating) return;
    setMessages((prev) => {
      const last = prev[prev.length - 1];
      if (last?.role === "ASSISTANT") return prev.slice(0, -1);
      return prev;
    });
    await runStream(
      (handlers, signal) =>
        chatApi.streamRegenerate(agent.id, conversationId, handlers, signal),
      { retry: { type: "regenerate" } }
    );
  }, [agent.id, conversationId, isGenerating, runStream]);

  const continueGenerating = useCallback(
    async (messageId: string) => {
      if (!conversationId || isGenerating) return;
      await runStream(
        (handlers, signal) =>
          chatApi.streamContinue(
            agent.id,
            conversationId,
            messageId,
            handlers,
            signal
          ),
        {
          retry: { type: "continue", messageId },
          replaceMessageId: messageId,
        }
      );
    },
    [agent.id, conversationId, isGenerating, runStream]
  );

  const stopGeneration = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const editMessage = useCallback(
    async (messageId: string, content: string) => {
      if (!conversationId || isGenerating) return;
      const previous = messages;
      const index = messages.findIndex((m) => m.id === messageId);
      setMessages((prev) => {
        const idx = prev.findIndex((m) => m.id === messageId);
        if (idx === -1) return prev;
        return prev
          .slice(0, idx)
          .concat({ ...prev[idx], content, metadata: { editedAt: new Date().toISOString() } });
      });
      try {
        await chatApi.updateMessage(agent.id, conversationId, messageId, content);
        await loadConversation(conversationId);
        await runStream(
          (handlers, signal) =>
            chatApi.streamGenerate(agent.id, conversationId, handlers, signal),
          { retry: { type: "regenerate" } }
        );
      } catch {
        setMessages(previous);
        setError("Failed to edit message");
      }
    },
    [agent.id, conversationId, isGenerating, loadConversation, messages, runStream]
  );

  const reactToMessage = useCallback(
    async (messageId: string, reaction: MessageReaction) => {
      if (!conversationId) return;
      const previous = messages;
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? { ...m, metadata: { ...m.metadata, reaction } }
            : m
        )
      );
      try {
        const { message } = await chatApi.setMessageReaction(
          agent.id,
          conversationId,
          messageId,
          reaction
        );
        setMessages((prev) =>
          prev.map((m) => (m.id === messageId ? message : m))
        );
      } catch {
        setMessages(previous);
        setError("Failed to save reaction");
      }
    },
    [agent.id, conversationId, messages]
  );

  const renameConversation = useCallback(
    async (id: string, title: string) => {
      setConversations((prev) =>
        prev.map((c) => (c.id === id ? { ...c, title } : c))
      );
      try {
        await chatApi.updateConversation(agent.id, id, { title });
        await refreshConversations();
      } catch {
        setError("Failed to rename conversation");
        await refreshConversations();
      }
    },
    [agent.id, refreshConversations]
  );

  const pinConversation = useCallback(
    async (id: string, pinned: boolean) => {
      setConversations((prev) =>
        prev.map((c) =>
          c.id === id
            ? { ...c, pinnedAt: pinned ? new Date().toISOString() : null }
            : c
        )
      );
      try {
        await chatApi.updateConversation(agent.id, id, { pinned });
        await refreshConversations();
      } catch {
        setError("Failed to update conversation");
        await refreshConversations();
      }
    },
    [agent.id, refreshConversations]
  );

  const deleteConversationById = useCallback(
    async (id: string) => {
      try {
        await chatApi.deleteConversation(agent.id, id);
        setConversations((prev) => prev.filter((c) => c.id !== id));
        if (conversationId === id) {
          setConversationId(null);
          setMessages([]);
          setConversationInUrl(null);
        }
      } catch {
        setError("Failed to delete conversation");
      }
    },
    [agent.id, conversationId, setConversationInUrl]
  );

  const exportConversation = useCallback(
    (id: string) => {
      const conversation = conversations.find((c) => c.id === id);
      const exportMessages =
        id === conversationId
          ? messages
          : undefined;
      if (exportMessages) {
        const md = conversationToMarkdown(
          conversation?.title ?? "Conversation",
          exportMessages,
          agent.name
        );
        downloadMarkdown(
          `${(conversation?.title ?? "chat").replace(/[^\w-]+/g, "-")}.md`,
          md
        );
        return;
      }
      chatApi.getConversation(agent.id, id).then((detail) => {
        const md = conversationToMarkdown(
          detail.title,
          detail.messages,
          agent.name
        );
        downloadMarkdown(
          `${detail.title.replace(/[^\w-]+/g, "-")}.md`,
          md
        );
      });
    },
    [agent.id, agent.name, conversationId, conversations, messages]
  );

  const retry = useCallback(async () => {
    if (!retryAction) return;
    setError(null);
    setRetryAction(null);

    if (retryAction.type === "send") {
      const activeId = conversationId ?? (await ensureConversation());
      try {
        const conversation = await chatApi.getConversation(agent.id, activeId);
        const last = conversation.messages.at(-1);
        const userAlreadySaved =
          last?.role === "USER" && last.content === retryAction.content;
        setMessages(conversation.messages.map(chatApi.serializeMessage));
        if (userAlreadySaved) {
          await runStream(
            (handlers, signal) =>
              chatApi.streamGenerate(agent.id, activeId, handlers, signal),
            { retry: retryAction }
          );
        } else {
          await sendMessage(retryAction.content);
        }
      } catch {
        setError("Failed to retry. Please try again.");
        setRetryAction(retryAction);
      }
      return;
    }

    if (retryAction.type === "continue" && conversationId) {
      await continueGenerating(retryAction.messageId);
      return;
    }

    if (conversationId) {
      await loadConversation(conversationId);
      await regenerate();
    }
  }, [
    agent.id,
    continueGenerating,
    conversationId,
    ensureConversation,
    loadConversation,
    regenerate,
    retryAction,
    runStream,
    sendMessage,
  ]);

  const dismissError = useCallback(() => {
    setError(null);
    setRetryAction(null);
  }, []);

  const lastMessage = messages[messages.length - 1];
  const canRegenerate =
    !isGenerating &&
    !retryAction &&
    messages.length > 0 &&
    lastMessage?.role === "ASSISTANT" &&
    !lastMessage.metadata?.incomplete;

  const canContinue =
    !isGenerating &&
    messages.length > 0 &&
    lastMessage?.role === "ASSISTANT" &&
    Boolean(lastMessage.metadata?.incomplete);

  return {
    agent,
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
    deleteConversation: deleteConversationById,
    exportConversation,
    retry,
    dismissError,
    hasRetry: Boolean(retryAction),
    retrievalContext,
    memoryContextCount,
    toolStatus,
  };
}
