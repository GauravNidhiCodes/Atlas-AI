"use client";

import { useEffect, useState, useMemo, isValidElement, Children } from "react";
import { Copy, Check } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { codeToHtml } from "shiki";
import { cn } from "@/lib/utils/cn";
import { Button } from "@/components/ui/button";

interface MarkdownContentProps {
  content: string;
  isStreaming?: boolean;
  className?: string;
}

function extractText(node: React.ReactNode): string {
  if (typeof node === "string") return node;
  if (typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractText).join("");
  if (isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractText(node.props.children);
  }
  return "";
}

function HighlightedCodeBlock({
  language,
  code,
}: {
  language: string;
  code: string;
}) {
  const [html, setHtml] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;

    codeToHtml(code, {
      lang: language || "text",
      theme: "github-dark-default",
    })
      .then((result) => {
        if (!cancelled) setHtml(result);
      })
      .catch(() => {
        if (!cancelled) setHtml(null);
      });

    return () => {
      cancelled = true;
    };
  }, [code, language]);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="group relative my-3 overflow-hidden rounded-md border border-border bg-muted/50">
      <div className="flex items-center justify-between border-b border-border bg-muted/30 px-3 py-1.5">
        <span className="font-mono text-xs text-muted-foreground">
          {language || "text"}
        </span>
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6 opacity-0 transition-opacity group-hover:opacity-100"
          onClick={handleCopy}
        >
          {copied ? (
            <Check className="h-3 w-3 text-emerald-400" />
          ) : (
            <Copy className="h-3 w-3" />
          )}
        </Button>
      </div>
      {html ? (
        <div
          className="overflow-x-auto p-3 text-xs [&_pre]:!bg-transparent [&_pre]:!m-0 [&_code]:!bg-transparent"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      ) : (
        <pre className="overflow-x-auto p-3">
          <code className="font-mono text-xs leading-relaxed">{code}</code>
        </pre>
      )}
    </div>
  );
}

export function MarkdownContent({
  content,
  isStreaming,
  className,
}: MarkdownContentProps) {
  const components = useMemo(
    () => ({
      code({ className: codeClassName, children, ...props }: React.ComponentProps<"code">) {
        const match = /language-(\w+)/.exec(codeClassName ?? "");
        const codeText = extractText(children).replace(/\n$/, "");

        const isBlock =
          match ||
          (typeof children === "string" && children.includes("\n")) ||
          (Array.isArray(children) &&
            Children.toArray(children).some(
              (c) => typeof c === "string" && c.includes("\n")
            ));

        if (isBlock && codeText) {
          return (
            <HighlightedCodeBlock
              language={match?.[1] ?? "text"}
              code={codeText}
            />
          );
        }

        return (
          <code
            className={cn(
              "rounded bg-muted px-1 py-0.5 font-mono text-xs",
              codeClassName
            )}
            {...props}
          >
            {children}
          </code>
        );
      },
      pre({ children }: { children?: React.ReactNode }) {
        return <>{children}</>;
      },
    }),
    []
  );

  return (
    <div
      className={cn(
        "prose-atlas text-sm",
        isStreaming && "typing-cursor",
        className
      )}
    >
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {content}
      </ReactMarkdown>
    </div>
  );
}
