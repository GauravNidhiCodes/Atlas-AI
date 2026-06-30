"use client";

import {
  forwardRef,
  useState,
  useRef,
  useEffect,
  useImperativeHandle,
} from "react";
import {
  ArrowUp,
  Square,
  RotateCcw,
  Paperclip,
  Play,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils/cn";
import { MAX_MESSAGE_LENGTH } from "@/lib/chat/types";

export interface ChatComposerHandle {
  focus: () => void;
}

interface ChatComposerProps {
  onSend: (message: string) => void;
  onStop?: () => void;
  onRegenerate?: () => void;
  onContinue?: () => void;
  isGenerating?: boolean;
  canRegenerate?: boolean;
  canContinue?: boolean;
  placeholder?: string;
}

export const ChatComposer = forwardRef<ChatComposerHandle, ChatComposerProps>(
  function ChatComposer(
    {
      onSend,
      onStop,
      onRegenerate,
      onContinue,
      isGenerating,
      canRegenerate,
      canContinue,
      placeholder = "Send a message...",
    },
    ref
  ) {
    const [value, setValue] = useState("");
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    useImperativeHandle(ref, () => ({
      focus: () => textareaRef.current?.focus(),
    }));

    useEffect(() => {
      if (textareaRef.current) {
        textareaRef.current.style.height = "auto";
        textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
      }
    }, [value]);

    const trimmed = value.trim();
    const charCount = value.length;
    const isOverLimit = charCount > MAX_MESSAGE_LENGTH;

    const handleSubmit = () => {
      if (!trimmed || isGenerating || isOverLimit) return;
      onSend(trimmed);
      setValue("");
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSubmit();
      }
    };

    return (
      <div className="border-t border-border p-3 sm:p-4 lg:px-6">
        <div className="mx-auto max-w-3xl space-y-2">
          {(canContinue || canRegenerate) && !isGenerating && (
            <div className="flex flex-wrap justify-center gap-2">
              {canContinue && onContinue && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="gap-1.5 text-muted-foreground"
                  onClick={onContinue}
                  aria-label="Continue generating"
                >
                  <Play className="h-3.5 w-3.5" />
                  Continue generating
                </Button>
              )}
              {canRegenerate && onRegenerate && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="gap-1.5 text-muted-foreground"
                  onClick={onRegenerate}
                  aria-label="Regenerate response"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Regenerate response
                </Button>
              )}
            </div>
          )}

          <div className="relative rounded-lg border border-border bg-card transition-shadow focus-within:ring-1 focus-within:ring-ring">
            <div className="flex items-end gap-1 p-2">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0 text-muted-foreground"
                title="Attach file (coming soon)"
                disabled
                aria-label="Attach file (coming soon)"
              >
                <Paperclip className="h-4 w-4" />
              </Button>

              <Textarea
                ref={textareaRef}
                value={value}
                onChange={(e) =>
                  setValue(e.target.value.slice(0, MAX_MESSAGE_LENGTH + 100))
                }
                onKeyDown={handleKeyDown}
                placeholder={placeholder}
                disabled={isGenerating}
                rows={1}
                aria-label="Message input"
                className="min-h-[44px] max-h-[200px] flex-1 resize-none border-0 bg-transparent focus-visible:ring-0"
              />

              <div className="flex shrink-0 items-center gap-1 pb-0.5">
                {isGenerating ? (
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8"
                    onClick={onStop}
                    aria-label="Stop generation"
                  >
                    <Square className="h-3.5 w-3.5" />
                  </Button>
                ) : (
                  <Button
                    size="icon"
                    className={cn(
                      "h-8 w-8 transition-opacity",
                      trimmed && !isOverLimit ? "opacity-100" : "opacity-40"
                    )}
                    disabled={!trimmed || isOverLimit}
                    onClick={handleSubmit}
                    aria-label="Send message"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-1 px-1 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted-foreground">
              Enter to send · Shift+Enter for newline · ⌘N new chat · ⌘/ focus
            </p>
            <p
              className={cn(
                "text-xs tabular-nums",
                isOverLimit ? "text-destructive" : "text-muted-foreground"
              )}
              aria-live="polite"
            >
              {charCount.toLocaleString()} / {MAX_MESSAGE_LENGTH.toLocaleString()}
            </p>
          </div>
        </div>
      </div>
    );
  }
);
