"use client";

import { useEffect } from "react";

interface UseChatKeyboardOptions {
  onNewChat: () => void;
  onFocusComposer: () => void;
  onToggleSidebar: () => void;
  onEscape?: () => void;
  disabled?: boolean;
}

export function useChatKeyboard({
  onNewChat,
  onFocusComposer,
  onToggleSidebar,
  onEscape,
  disabled,
}: UseChatKeyboardOptions) {
  useEffect(() => {
    if (disabled) return;

    const handler = (event: KeyboardEvent) => {
      const mod = event.metaKey || event.ctrlKey;
      const target = event.target as HTMLElement;
      const isTyping =
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable;

      if (mod && event.key.toLowerCase() === "n") {
        event.preventDefault();
        onNewChat();
        return;
      }

      if (mod && event.key.toLowerCase() === "k") {
        event.preventDefault();
        onToggleSidebar();
        return;
      }

      if (mod && event.key === "/") {
        event.preventDefault();
        onFocusComposer();
        return;
      }

      if (event.key === "Escape" && !isTyping) {
        onEscape?.();
      }
    };

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [disabled, onEscape, onFocusComposer, onNewChat, onToggleSidebar]);
}
