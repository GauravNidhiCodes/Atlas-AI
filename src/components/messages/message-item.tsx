"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  Bot,
  User,
  Copy,
  Check,
  Pencil,
  ThumbsUp,
  ThumbsDown,
  Play,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MarkdownContent } from "./markdown-content";
import { MessageCitations } from "./message-citations";
import type { ChatMessage, MessageReaction } from "@/lib/chat/types";
import type { RetrievalCitation } from "@/lib/knowledge/types";

interface MessageItemProps {
  message: ChatMessage;
  agentColor: string;
  isStreaming?: boolean;
  onEdit?: (messageId: string, content: string) => void;
  onReact?: (messageId: string, reaction: MessageReaction) => void;
  onContinue?: (messageId: string) => void;
}

export function MessageItem({
  message,
  agentColor,
  isStreaming,
  onEdit,
  onReact,
  onContinue,
}: MessageItemProps) {
  const isUser = message.role === "USER";
  const [copied, setCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(message.content);
  const reaction = message.metadata?.reaction as MessageReaction | undefined;
  const isIncomplete = Boolean(message.metadata?.incomplete);
  const isEdited = Boolean(message.metadata?.editedAt);
  const citations = message.metadata?.citations as
    | RetrievalCitation[]
    | undefined;
  const canEdit = isUser && onEdit && !isStreaming && !message.id.startsWith("temp-");
  const canReact = !isUser && onReact && !isStreaming;
  const canContinue = !isUser && isIncomplete && onContinue && !isStreaming;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSaveEdit = () => {
    const trimmed = editValue.trim();
    if (!trimmed || trimmed === message.content) {
      setIsEditing(false);
      return;
    }
    onEdit?.(message.id, trimmed);
    setIsEditing(false);
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.25, 0.1, 0.25, 1] }}
      className={cn("group flex gap-3", isUser ? "flex-row-reverse" : "flex-row")}
      aria-label={isUser ? "Your message" : "Assistant message"}
    >
      <div
        className={cn(
          "flex h-8 w-8 shrink-0 items-center justify-center rounded-md",
          isUser ? "bg-secondary" : ""
        )}
        style={!isUser ? { backgroundColor: `${agentColor}20` } : undefined}
        aria-hidden
      >
        {isUser ? (
          <User className="h-4 w-4 text-muted-foreground" />
        ) : (
          <Bot className="h-4 w-4" style={{ color: agentColor }} />
        )}
      </div>

      <div
        className={cn(
          "max-w-[min(80%,720px)] min-w-0",
          isUser ? "text-right" : "text-left"
        )}
      >
        <div
          className={cn(
            "inline-block rounded-lg px-4 py-2.5 text-left",
            isUser
              ? "bg-secondary text-secondary-foreground"
              : "bg-muted/30 border border-border/50"
          )}
        >
          {isEditing ? (
            <div className="space-y-2 min-w-[240px]">
              <Textarea
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                className="min-h-[80px] text-sm"
                aria-label="Edit message"
              />
              <div className="flex justify-end gap-2">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setIsEditing(false)}
                >
                  Cancel
                </Button>
                <Button size="sm" onClick={handleSaveEdit}>
                  Save & regenerate
                </Button>
              </div>
            </div>
          ) : isUser ? (
            <p className="text-sm leading-relaxed whitespace-pre-wrap">
              {message.content}
            </p>
          ) : (
            <>
              <MarkdownContent content={message.content} isStreaming={isStreaming} />
              {!isStreaming && citations && citations.length > 0 && (
                <MessageCitations citations={citations} />
              )}
            </>
          )}
        </div>

        {(isEdited || isIncomplete) && !isEditing && (
          <p className="mt-1 text-[10px] text-muted-foreground">
            {isEdited && "Edited · "}
            {isIncomplete && "Generation stopped — continue to finish"}
          </p>
        )}

        {!isStreaming && !isEditing && (
          <div
            className={cn(
              "mt-1.5 flex flex-wrap items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100",
              isUser ? "justify-end" : "justify-start"
            )}
          >
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={handleCopy}
              aria-label={copied ? "Copied" : "Copy message"}
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
            </Button>

            {canEdit && (
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => {
                  setEditValue(message.content);
                  setIsEditing(true);
                }}
                aria-label="Edit message"
              >
                <Pencil className="h-3.5 w-3.5" />
              </Button>
            )}

            {canContinue && (
              <Button
                variant="ghost"
                size="sm"
                className="h-7 gap-1 px-2 text-xs"
                onClick={() => onContinue(message.id)}
                aria-label="Continue generating"
              >
                <Play className="h-3 w-3" />
                Continue
              </Button>
            )}

            {canReact && (
              <>
                <Button
                  variant="ghost"
                  size="icon"
                  className={cn(
                    "h-7 w-7",
                    reaction === "up" && "text-emerald-400"
                  )}
                  onClick={() =>
                    onReact(message.id, reaction === "up" ? null : "up")
                  }
                  aria-label="Thumbs up"
                  aria-pressed={reaction === "up"}
                >
                  <ThumbsUp className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className={cn(
                    "h-7 w-7",
                    reaction === "down" && "text-destructive"
                  )}
                  onClick={() =>
                    onReact(message.id, reaction === "down" ? null : "down")
                  }
                  aria-label="Thumbs down"
                  aria-pressed={reaction === "down"}
                >
                  <ThumbsDown className="h-3.5 w-3.5" />
                </Button>
              </>
            )}
          </div>
        )}
      </div>
    </motion.article>
  );
}
