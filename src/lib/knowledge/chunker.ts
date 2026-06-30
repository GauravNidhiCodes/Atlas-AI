import type { TextChunk } from "./types";
import { CHUNK_OVERLAP, CHUNK_SIZE } from "./constants";

function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

function splitRecursive(text: string, separators: string[]): string[] {
  if (text.length <= CHUNK_SIZE) return [text];

  const separator = separators.find((s) => text.includes(s)) ?? "";
  const parts = separator ? text.split(separator) : [text];

  const chunks: string[] = [];
  let current = "";

  for (const part of parts) {
    const piece = separator && current ? part + separator : part;
    if ((current + piece).length > CHUNK_SIZE && current) {
      chunks.push(current.trim());
      const overlap = current.slice(-CHUNK_OVERLAP);
      current = overlap + piece;
    } else {
      current += piece;
    }
  }

  if (current.trim()) chunks.push(current.trim());

  const oversized = chunks.filter((c) => c.length > CHUNK_SIZE);
  if (oversized.length > 0 && separators.length > 1) {
    return splitRecursive(text, separators.slice(1));
  }

  return chunks;
}

export function chunkDocument(
  text: string,
  docMetadata?: Record<string, unknown>
): TextChunk[] {
  const normalized = text.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (!normalized) return [];

  const rawChunks = splitRecursive(normalized, ["\n\n", "\n", ". ", " "]);

  return rawChunks
    .map((content, index) => ({
      content,
      index,
      tokenCount: estimateTokens(content),
      metadata: docMetadata,
    }))
    .filter((chunk) => chunk.content.length > 0);
}

export function buildContextBlock(
  chunks: Array<{
    documentName: string;
    chunkIndex: number;
    content: string;
  }>
): string {
  return chunks
    .map(
      (chunk, i) =>
        `[${i + 1}] Source: ${chunk.documentName} (chunk ${chunk.chunkIndex + 1})\n${chunk.content}`
    )
    .join("\n\n---\n\n");
}
