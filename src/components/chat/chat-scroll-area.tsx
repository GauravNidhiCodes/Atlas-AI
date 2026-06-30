"use client";

import { forwardRef, useEffect, useRef } from "react";

interface ChatScrollAreaProps {
  children: React.ReactNode;
  deps?: unknown[];
}

export const ChatScrollArea = forwardRef<HTMLDivElement, ChatScrollAreaProps>(
  function ChatScrollArea({ children, deps = [] }, ref) {
    const innerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
      const el = innerRef.current;
      if (!el) return;
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    }, [children, ...deps]);

    const setRef = (node: HTMLDivElement | null) => {
      innerRef.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    };

    return (
      <div
        ref={setRef}
        className="flex-1 overflow-y-auto px-3 py-4 sm:px-4 lg:px-6"
        role="region"
        aria-label="Messages"
      >
        <div className="mx-auto max-w-3xl">{children}</div>
      </div>
    );
  }
);
