import { knowledgeChunkRepository } from "@/repositories/knowledge-chunk.repository";
import { generateEmbedding } from "@/lib/knowledge/embeddings";
import { buildContextBlock } from "@/lib/knowledge/chunker";
import { buildChatSystemPrompt } from "@/lib/memory/context";
import type { MemoryRetrievalResult } from "@/lib/memory/types";
import type { RetrievalResult } from "@/lib/knowledge/types";
import { RETRIEVAL_TOP_K } from "@/lib/knowledge/constants";
import { memoryRetrievalService } from "@/services/memory-retrieval.service";

export interface ChatContextResult {
  memory: MemoryRetrievalResult | null;
  knowledge: RetrievalResult | null;
  systemPrompt: string;
}

export const retrievalService = {
  async hybridRetrieve(
    agentId: string,
    query: string,
    limit = RETRIEVAL_TOP_K
  ): Promise<RetrievalResult | null> {
    const trimmed = query.trim();
    if (!trimmed) return null;

    const queryEmbedding = await generateEmbedding(trimmed);
    const results = await knowledgeChunkRepository.hybridSearch(
      agentId,
      queryEmbedding,
      trimmed,
      limit
    );

    if (results.length === 0) return null;

    const chunks = results.map((r) => ({
      id: r.id,
      documentId: r.documentId,
      documentName: r.documentName,
      chunkIndex: r.chunkIndex,
      content: r.content,
      score: r.combinedScore,
    }));

    const citations = results.map((r) => ({
      documentId: r.documentId,
      documentName: r.documentName,
      chunkId: r.id,
      chunkIndex: r.chunkIndex,
      excerpt: r.content.slice(0, 200) + (r.content.length > 200 ? "…" : ""),
      score: r.combinedScore,
    }));

    return {
      chunks,
      citations,
      contextBlock: buildContextBlock(chunks),
    };
  },

  async buildChatContext(
    agentId: string,
    userId: string,
    query: string,
    baseSystem: string
  ): Promise<ChatContextResult> {
    const [memory, knowledge] = await Promise.all([
      memoryRetrievalService.retrieve(agentId, userId, query),
      this.hybridRetrieve(agentId, query),
    ]);

    const systemPrompt = buildChatSystemPrompt(
      baseSystem,
      memory?.contextBlock ?? null,
      knowledge?.contextBlock ?? null
    );

    return { memory, knowledge, systemPrompt };
  },
};

export function buildRagSystemPrompt(baseSystem: string, contextBlock: string): string {
  return buildChatSystemPrompt(baseSystem, null, contextBlock);
}

export function appendCitationsFooter(
  response: string,
  citations: RetrievalResult["citations"]
): string {
  if (citations.length === 0) return response;

  const footer = citations
    .map(
      (c, i) =>
        `[${i + 1}] ${c.documentName} (chunk ${c.chunkIndex + 1})`
    )
    .join("\n");

  return `${response.trim()}\n\n---\n**Sources**\n${footer}`;
}
