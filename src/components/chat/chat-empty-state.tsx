"use client";

import { Sparkles } from "lucide-react";

interface ChatEmptyStateProps {
  agentName: string;
  agentColor: string;
  onSuggestionClick: (text: string) => void;
}

const suggestions = [
  "What can you help me with?",
  "Summarize our last project update",
  "Draft a concise email reply",
];

export function ChatEmptyState({
  agentName,
  agentColor,
  onSuggestionClick,
}: ChatEmptyStateProps) {
  return (
    <div
      className="flex flex-1 flex-col items-center justify-center px-4 py-8 text-center"
      role="region"
      aria-label="Empty chat"
    >
      <div
        className="mb-5 flex h-14 w-14 items-center justify-center rounded-xl text-2xl font-semibold shadow-sm"
        style={{ backgroundColor: `${agentColor}18`, color: agentColor }}
        aria-hidden
      >
        {agentName.charAt(0)}
      </div>
      <h2 className="text-base font-medium">Chat with {agentName}</h2>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">
        Ask anything, edit messages, pin conversations, and export chats as
        Markdown. Press{" "}
        <kbd className="rounded border border-border px-1.5 py-0.5 text-[10px] font-mono">
          ⌘/
        </kbd>{" "}
        to focus the composer.
      </p>
      <div className="mt-6 flex w-full max-w-lg flex-col gap-2">
        {suggestions.map((suggestion) => (
          <button
            key={suggestion}
            type="button"
            onClick={() => onSuggestionClick(suggestion)}
            className="flex items-center gap-2 rounded-lg border border-border/70 bg-card px-4 py-3 text-left text-sm transition-colors hover:border-border hover:bg-muted/40"
          >
            <Sparkles className="h-4 w-4 shrink-0 text-muted-foreground" />
            {suggestion}
          </button>
        ))}
      </div>
    </div>
  );
}
