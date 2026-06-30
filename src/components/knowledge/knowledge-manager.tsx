"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Upload,
  FileText,
  Trash2,
  RefreshCw,
  Loader2,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { parseApiResponse } from "@/lib/api/client";
import { formatRelativeTime } from "@/lib/constants";

export interface KnowledgeDocument {
  id: string;
  name: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  status: "PENDING" | "PROCESSING" | "INDEXED" | "FAILED";
  progress: number;
  chunkCount: number;
  errorMessage?: string | null;
  indexedAt?: string | null;
  createdAt: string;
  _count?: { chunks: number };
}

interface KnowledgeManagerProps {
  agentId: string;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function StatusBadge({ status }: { status: KnowledgeDocument["status"] }) {
  const config = {
    PENDING: { label: "Queued", variant: "outline" as const },
    PROCESSING: { label: "Indexing", variant: "info" as const },
    INDEXED: { label: "Indexed", variant: "success" as const },
    FAILED: { label: "Failed", variant: "error" as const },
  };
  const { label, variant } = config[status];
  return <Badge variant={variant}>{label}</Badge>;
}

export function KnowledgeManager({ agentId }: KnowledgeManagerProps) {
  const [documents, setDocuments] = useState<KnowledgeDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const fetchDocuments = useCallback(async () => {
    try {
      const res = await fetch(`/api/agents/${agentId}/knowledge`);
      const data = await parseApiResponse<{ documents: KnowledgeDocument[] }>(res);
      setDocuments(data.documents);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load documents");
    } finally {
      setLoading(false);
    }
  }, [agentId]);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  useEffect(() => {
    const hasActive = documents.some(
      (d) => d.status === "PENDING" || d.status === "PROCESSING"
    );
    if (!hasActive) return;
    const interval = setInterval(fetchDocuments, 2000);
    return () => clearInterval(interval);
  }, [documents, fetchDocuments]);

  const uploadFiles = async (files: FileList | File[]) => {
    setUploading(true);
    setError("");
    try {
      for (const file of Array.from(files)) {
        const formData = new FormData();
        formData.append("file", file);
        const res = await fetch(`/api/agents/${agentId}/knowledge`, {
          method: "POST",
          body: formData,
        });
        await parseApiResponse(res);
      }
      await fetchDocuments();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (documentId: string) => {
    if (!confirm("Delete this document and all its indexed chunks?")) return;
    try {
      await parseApiResponse(
        await fetch(`/api/agents/${agentId}/knowledge/${documentId}`, {
          method: "DELETE",
        })
      );
      setDocuments((prev) => prev.filter((d) => d.id !== documentId));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Delete failed");
    }
  };

  const handleReindex = async (documentId: string) => {
    try {
      await parseApiResponse(
        await fetch(`/api/agents/${agentId}/knowledge/${documentId}/reindex`, {
          method: "POST",
        })
      );
      await fetchDocuments();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Reindex failed");
    }
  };

  return (
    <div className="space-y-6">
      <div
        role="button"
        tabIndex={0}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          if (e.dataTransfer.files.length) uploadFiles(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
        }}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed p-10 transition-colors",
          dragOver
            ? "border-primary bg-primary/5"
            : "border-border hover:border-muted-foreground/50 hover:bg-muted/20"
        )}
        aria-label="Upload knowledge documents"
      >
        <input
          ref={inputRef}
          type="file"
          className="hidden"
          accept=".pdf,.docx,.txt,.md,.markdown,.csv"
          multiple
          onChange={(e) => e.target.files && uploadFiles(e.target.files)}
        />
        {uploading ? (
          <Loader2 className="mb-3 h-8 w-8 animate-spin text-muted-foreground" />
        ) : (
          <Upload className="mb-3 h-8 w-8 text-muted-foreground" />
        )}
        <p className="text-sm font-medium">
          {uploading ? "Uploading…" : "Drop files or click to upload"}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          PDF, DOCX, TXT, Markdown, CSV · Max 15 MB
        </p>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3" aria-busy="true">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-20 animate-pulse rounded-lg bg-muted/40" />
          ))}
        </div>
      ) : documents.length === 0 ? (
        <div className="rounded-lg border border-border/60 bg-muted/10 px-6 py-10 text-center">
          <FileText className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
          <p className="text-sm font-medium">No documents yet</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Upload files to build this agent&apos;s knowledge base. Indexed
            content is used for RAG-powered answers with citations.
          </p>
        </div>
      ) : (
        <ul className="space-y-3" aria-label="Knowledge documents">
          {documents.map((doc) => (
            <li
              key={doc.id}
              className="rounded-lg border border-border/60 bg-card p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <p className="truncate text-sm font-medium">
                      {doc.originalName}
                    </p>
                    <StatusBadge status={doc.status} />
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {formatBytes(doc.sizeBytes)}
                    {doc.chunkCount > 0 && ` · ${doc.chunkCount} chunks`}
                    {doc.indexedAt &&
                      ` · Indexed ${formatRelativeTime(new Date(doc.indexedAt))}`}
                  </p>
                  {doc.status === "PROCESSING" && (
                    <div className="mt-3">
                      <div className="mb-1 flex justify-between text-xs text-muted-foreground">
                        <span>Indexing…</span>
                        <span>{doc.progress}%</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary transition-all duration-300"
                          style={{ width: `${doc.progress}%` }}
                        />
                      </div>
                    </div>
                  )}
                  {doc.status === "INDEXED" && (
                    <p className="mt-2 flex items-center gap-1 text-xs text-emerald-500">
                      <CheckCircle2 className="h-3 w-3" />
                      Ready for semantic search
                    </p>
                  )}
                  {doc.status === "FAILED" && doc.errorMessage && (
                    <p className="mt-2 text-xs text-destructive">
                      {doc.errorMessage}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 gap-1">
                  {(doc.status === "FAILED" || doc.status === "INDEXED") && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => handleReindex(doc.id)}
                      aria-label="Reindex document"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-destructive hover:text-destructive"
                    onClick={() => handleDelete(doc.id)}
                    aria-label="Delete document"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
