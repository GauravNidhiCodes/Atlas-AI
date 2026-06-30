import { prisma } from "@/lib/db/prisma";
import { formatVectorForPg } from "@/lib/knowledge/embeddings";
import { RETRIEVAL_TOP_K } from "@/lib/knowledge/constants";

export interface ChunkSearchResult {
  id: string;
  documentId: string;
  documentName: string;
  chunkIndex: number;
  content: string;
  vectorScore: number;
  keywordScore: number;
  combinedScore: number;
}

export const knowledgeChunkRepository = {
  async deleteByDocument(documentId: string) {
    return prisma.knowledgeChunk.deleteMany({
      where: { documentId },
    });
  },

  async insertWithEmbedding(data: {
    id: string;
    agentId: string;
    documentId: string;
    chunkIndex: number;
    content: string;
    tokenCount: number;
    metadata?: Record<string, unknown>;
    embedding: number[];
  }) {
    const vector = formatVectorForPg(data.embedding);
    const metadataJson = data.metadata ? JSON.stringify(data.metadata) : null;

    await prisma.$executeRawUnsafe(
      `INSERT INTO knowledge_chunks (id, agent_id, document_id, chunk_index, content, token_count, metadata, embedding, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::vector, NOW(), NOW())`,
      data.id,
      data.agentId,
      data.documentId,
      data.chunkIndex,
      data.content,
      data.tokenCount,
      metadataJson,
      vector
    );
  },

  async hybridSearch(
    agentId: string,
    queryEmbedding: number[],
    queryText: string,
    limit = RETRIEVAL_TOP_K
  ): Promise<ChunkSearchResult[]> {
    const vector = formatVectorForPg(queryEmbedding);
    const searchLimit = limit * 3;

    const rows = await prisma.$queryRawUnsafe<
      Array<{
        id: string;
        document_id: string;
        document_name: string;
        chunk_index: number;
        content: string;
        vector_score: number;
        keyword_score: number;
      }>
    >(
      `
      WITH vector_hits AS (
        SELECT
          c.id,
          c.document_id,
          f.original_name AS document_name,
          c.chunk_index,
          c.content,
          1 - (c.embedding <=> $1::vector) AS vector_score
        FROM knowledge_chunks c
        JOIN knowledge_files f ON f.id = c.document_id
        WHERE c.agent_id = $2 AND f.status = 'INDEXED'
        ORDER BY c.embedding <=> $1::vector
        LIMIT $3
      ),
      keyword_hits AS (
        SELECT
          c.id,
          c.document_id,
          f.original_name AS document_name,
          c.chunk_index,
          c.content,
          ts_rank(
            to_tsvector('english', c.content),
            plainto_tsquery('english', $4)
          ) AS keyword_score
        FROM knowledge_chunks c
        JOIN knowledge_files f ON f.id = c.document_id
        WHERE c.agent_id = $2
          AND f.status = 'INDEXED'
          AND to_tsvector('english', c.content) @@ plainto_tsquery('english', $4)
        ORDER BY keyword_score DESC
        LIMIT $3
      ),
      combined AS (
        SELECT
          COALESCE(v.id, k.id) AS id,
          COALESCE(v.document_id, k.document_id) AS document_id,
          COALESCE(v.document_name, k.document_name) AS document_name,
          COALESCE(v.chunk_index, k.chunk_index) AS chunk_index,
          COALESCE(v.content, k.content) AS content,
          COALESCE(v.vector_score, 0)::float AS vector_score,
          COALESCE(k.keyword_score, 0)::float AS keyword_score
        FROM vector_hits v
        FULL OUTER JOIN keyword_hits k ON v.id = k.id
      )
      SELECT * FROM combined
      ORDER BY (vector_score * 0.7 + keyword_score * 0.3) DESC
      LIMIT $5
      `,
      vector,
      agentId,
      searchLimit,
      queryText,
      limit
    );

    return rows.map((row) => ({
      id: row.id,
      documentId: row.document_id,
      documentName: row.document_name,
      chunkIndex: row.chunk_index,
      content: row.content,
      vectorScore: Number(row.vector_score),
      keywordScore: Number(row.keyword_score),
      combinedScore: Number(row.vector_score) * 0.7 + Number(row.keyword_score) * 0.3,
    }));
  },

  countByAgent(agentId: string) {
    return prisma.knowledgeChunk.count({ where: { agentId } });
  },
};
