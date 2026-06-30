"use client";

import { use, useCallback, useState } from "react";
import { Bot } from "lucide-react";
import { useChatStore } from "@/lib/stores/chat-store";
import { Header } from "@/components/layout/header";
import { AgentTabs } from "@/components/layout/agent-tabs";
import {
  MessageBubble,
  ChatScrollContainer,
} from "@/components/chat/markdown-renderer";
import { ChatInput } from "@/components/chat/chat-input";
import { ReasoningTimeline } from "@/components/chat/reasoning-timeline";
import type { AgentLoopStep } from "@/lib/ai/agent-loop";

interface AgentChatPageProps {
  params: Promise<{ agentId: string }>;
}

export default function AgentChatPage({ params }: AgentChatPageProps) {
  const { agentId } = use(params);
  const {
    messages,
    steps,
    isLoading,
    streamingContent,
    conversationId,
    addMessage,
    setSteps,
    addStep,
    updateStep,
    appendStreamingContent,
    finalizeStreaming,
    setLoading,
    setConversationId,
    reset,
  } = useChatStore();

  const [agentName] = useState("Agent");

  const handleSend = useCallback(
    async (content: string) => {
      addMessage({ role: "user", content });
      setLoading(true);
      setSteps([]);

      try {
        const res = await fetch(`/api/agents/${agentId}/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content, conversationId }),
        });

        if (!res.ok || !res.body) {
          throw new Error("Chat request failed");
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            try {
              const event = JSON.parse(line.slice(6));

              if (event.type === "conversation_id") {
                setConversationId(event.conversationId);
              } else if (event.type === "step_start") {
                addStep(event.step as AgentLoopStep);
              } else if (event.type === "step_complete") {
                updateStep(event.step.id, event.step);
              } else if (event.type === "response_chunk") {
                appendStreamingContent(event.chunk);
              } else if (event.type === "complete") {
                finalizeStreaming();
              } else if (event.type === "error") {
                addMessage({ role: "assistant", content: `Error: ${event.error}` });
              }
            } catch {
              // Skip malformed SSE lines
            }
          }
        }

        finalizeStreaming();
      } catch {
        addMessage({
          role: "assistant",
          content: "Something went wrong. Check your connection and try again.",
        });
      } finally {
        setLoading(false);
      }
    },
    [
      agentId,
      conversationId,
      addMessage,
      setSteps,
      addStep,
      updateStep,
      appendStreamingContent,
      finalizeStreaming,
      setLoading,
      setConversationId,
    ]
  );

  return (
    <>
      <Header
        title={agentName}
        description="Chat with your agent"
        actions={
          <div
            className="h-2 w-2 rounded-full bg-emerald-400"
            title="Active"
          />
        }
      />
      <AgentTabs agentId={agentId} />

      <ChatScrollContainer>
        {messages.length === 0 && !streamingContent && (
          <div className="flex flex-col items-center justify-center h-64 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-muted mb-4">
              <Bot className="h-6 w-6 text-muted-foreground" />
            </div>
            <p className="text-sm font-medium">Start a conversation</p>
            <p className="text-xs text-muted-foreground mt-1 max-w-sm">
              Your agent will think, plan, and use tools as needed to respond.
            </p>
          </div>
        )}

        {messages
          .filter((msg) => msg.role !== "system")
          .map((msg) => (
            <MessageBubble
              key={msg.id}
              role={msg.role as "user" | "assistant"}
              content={msg.content}
            />
          ))}

        {streamingContent && (
          <MessageBubble
            role="assistant"
            content={streamingContent}
            isStreaming
          />
        )}
      </ChatScrollContainer>

      {(steps.length > 0 || isLoading) && (
        <ReasoningTimeline steps={steps} />
      )}

      <ChatInput onSend={handleSend} isLoading={isLoading} />
    </>
  );
}
