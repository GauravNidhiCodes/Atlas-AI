import { knowledgeChunkRepository } from "@/repositories/knowledge-chunk.repository";
import { generateEmbedding } from "@/lib/knowledge/embeddings";
import { buildContextBlock } from "@/lib/knowledge/chunker";
import type { RetrievalResult } from "@/lib/knowledge/types";
import { RETRIEVAL_TOP_K } from "@/lib/knowledge/constants";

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
};

export function buildRagSystemPrompt(baseSystem: string, contextBlock: string): string {
  return `${baseSystem}

## Knowledge Base Context
Use the following retrieved excerpts to answer the user's question. Cite sources inline using [1], [2], etc. matching the source numbers below. If the context doesn't contain relevant information, say so clearly rather than inventing facts.

${contextBlock}

Always include source citations like [1] when using retrieved information.`;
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
