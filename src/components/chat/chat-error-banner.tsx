"use client";

import { RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ChatErrorBannerProps {
  message: string;
  onRetry?: () => void;
  onDismiss?: () => void;
}

export function ChatErrorBanner({
  message,
  onRetry,
  onDismiss,
}: ChatErrorBannerProps) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-destructive/30 bg-destructive/10 px-4 py-2.5">
      <p className="text-xs text-destructive">{message}</p>
      <div className="flex shrink-0 items-center gap-1">
        {onRetry && (
          <Button
            variant="ghost"
            size="sm"
            className="h-7 gap-1.5 text-xs text-destructive hover:text-destructive"
            onClick={onRetry}
          >
            <RotateCcw className="h-3 w-3" />
            Retry
          </Button>
        )}
        {onDismiss && (
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-destructive hover:text-destructive"
            onClick={onDismiss}
          >
            <X className="h-3 w-3" />
          </Button>
        )}
      </div>
    </div>
  );
}
