import { prisma } from "@/lib/db/prisma";
import { formatVectorForPg } from "@/lib/knowledge/embeddings";
import {
  MEMORY_HYBRID_KEYWORD_WEIGHT,
  MEMORY_HYBRID_VECTOR_WEIGHT,
  MEMORY_RETRIEVAL_TOP_K,
} from "@/lib/memory/constants";
import type { MemoryCategory } from "@/lib/memory/constants";
import type { Prisma } from "@prisma/client";
import type { ListMemoriesInput } from "@/validators/memory.validator";
import type { MemorySearchResult } from "@/lib/memory/types";

function buildWhere(
  agentId: string,
  userId: string,
  input: ListMemoriesInput
): Prisma.MemoryWhereInput {
  const where: Prisma.MemoryWhereInput = { agentId, userId };

  if (input.category) where.category = input.category;
  if (input.pinned !== undefined) where.isPinned = input.pinned;
  if (input.search) {
    where.OR = [
      { content: { contains: input.search, mode: "insensitive" } },
    ];
  }

  return where;
}

export const memoryRepository = {
  findById(id: string, agentId: string, userId: string) {
    return prisma.memory.findFirst({ where: { id, agentId, userId } });
  },

  list(agentId: string, userId: string, input: ListMemoriesInput) {
    const where = buildWhere(agentId, userId, input);
    const skip = (input.page - 1) * input.limit;

    return prisma.$transaction([
      prisma.memory.findMany({
        where,
        orderBy: [
          { isPinned: "desc" },
          { importance: "desc" },
          { lastAccessedAt: "desc" },
          { createdAt: "desc" },
        ],
        skip,
        take: input.limit,
      }),
      prisma.memory.count({ where }),
    ]);
  },

  async getStats(agentId: string, userId: string) {
    const [total, pinned, categories] = await prisma.$transaction([
      prisma.memory.count({ where: { agentId, userId } }),
      prisma.memory.count({ where: { agentId, userId, isPinned: true } }),
      prisma.memory.groupBy({
        by: ["category"],
        where: { agentId, userId },
        _count: { category: true },
        orderBy: { category: "asc" },
      }),
    ]);

    return { total, pinned, categories };
  },

  create(data: Prisma.MemoryCreateInput) {
    return prisma.memory.create({ data });
  },

  update(id: string, agentId: string, userId: string, data: Prisma.MemoryUpdateInput) {
    return prisma.memory.updateMany({
      where: { id, agentId, userId },
      data,
    });
  },

  delete(id: string, agentId: string, userId: string) {
    return prisma.memory.deleteMany({ where: { id, agentId, userId } });
  },

  findPinned(agentId: string, userId: string, limit = 10) {
    return prisma.memory.findMany({
      where: { agentId, userId, isPinned: true },
      orderBy: [{ importance: "desc" }, { updatedAt: "desc" }],
      take: limit,
    });
  },

  async insertWithEmbedding(data: {
    id: string;
    agentId: string;
    userId: string;
    conversationId?: string | null;
    category: MemoryCategory;
    source: "MANUAL" | "CONVERSATION" | "TOOL" | "SYSTEM";
    content: string;
    importance: number;
    isPinned: boolean;
    embedding: number[];
  }) {
    const vector = formatVectorForPg(data.embedding);

    await prisma.$executeRawUnsafe(
      `INSERT INTO memories (
        id, agent_id, user_id, conversation_id, category, source, content,
        importance, is_pinned, access_count, embedding, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5::"MemoryCategory", $6::"MemorySource", $7, $8, $9, 0, $10::vector, NOW(), NOW())`,
      data.id,
      data.agentId,
      data.userId,
      data.conversationId ?? null,
      data.category,
      data.source,
      data.content,
      data.importance,
      data.isPinned,
      vector
    );
  },

  async updateEmbedding(
    id: string,
    agentId: string,
    userId: string,
    content: string,
    embedding: number[],
    fields?: {
      category?: MemoryCategory;
      importance?: number;
      isPinned?: boolean;
    }
  ) {
    const vector = formatVectorForPg(embedding);
    const sets = ["content = $4", "embedding = $5::vector", "updated_at = NOW()"];
    const params: unknown[] = [id, agentId, userId, content, vector];
    let idx = 6;

    if (fields?.category !== undefined) {
      sets.push(`category = $${idx}::"MemoryCategory"`);
      params.push(fields.category);
      idx++;
    }
    if (fields?.importance !== undefined) {
      sets.push(`importance = $${idx}`);
      params.push(fields.importance);
      idx++;
    }
    if (fields?.isPinned !== undefined) {
      sets.push(`is_pinned = $${idx}`);
      params.push(fields.isPinned);
    }

    await prisma.$executeRawUnsafe(
      `UPDATE memories SET ${sets.join(", ")} WHERE id = $1 AND agent_id = $2 AND user_id = $3`,
      ...params
    );
  },

  async hybridSearch(
    agentId: string,
    userId: string,
    queryEmbedding: number[],
    queryText: string,
    limit = MEMORY_RETRIEVAL_TOP_K
  ): Promise<MemorySearchResult[]> {
    const vector = formatVectorForPg(queryEmbedding);
    const searchLimit = limit * 3;

    const rows = await prisma.$queryRawUnsafe<
      Array<{
        id: string;
        content: string;
        category: MemoryCategory;
        importance: number;
        is_pinned: boolean;
        access_count: number;
        vector_score: number;
        keyword_score: number;
        last_accessed_at: Date | null;
        created_at: Date;
      }>
    >(
      `
      WITH vector_hits AS (
        SELECT
          m.id,
          m.content,
          m.category,
          m.importance,
          m.is_pinned,
          m.access_count,
          m.last_accessed_at,
          m.created_at,
          1 - (m.embedding <=> $1::vector) AS vector_score
        FROM memories m
        WHERE m.agent_id = $2
          AND m.user_id = $3
          AND m.embedding IS NOT NULL
        ORDER BY m.embedding <=> $1::vector
        LIMIT $4
      ),
      keyword_hits AS (
        SELECT
          m.id,
          m.content,
          m.category,
          m.importance,
          m.is_pinned,
          m.access_count,
          m.last_accessed_at,
          m.created_at,
          ts_rank(
            to_tsvector('english', m.content),
            plainto_tsquery('english', $5)
          ) AS keyword_score
        FROM memories m
        WHERE m.agent_id = $2
          AND m.user_id = $3
          AND to_tsvector('english', m.content) @@ plainto_tsquery('english', $5)
        ORDER BY keyword_score DESC
        LIMIT $4
      ),
      combined AS (
        SELECT
          COALESCE(v.id, k.id) AS id,
          COALESCE(v.content, k.content) AS content,
          COALESCE(v.category, k.category) AS category,
          COALESCE(v.importance, k.importance) AS importance,
          COALESCE(v.is_pinned, k.is_pinned) AS is_pinned,
          COALESCE(v.access_count, k.access_count) AS access_count,
          COALESCE(v.last_accessed_at, k.last_accessed_at) AS last_accessed_at,
          COALESCE(v.created_at, k.created_at) AS created_at,
          COALESCE(v.vector_score, 0)::float AS vector_score,
          COALESCE(k.keyword_score, 0)::float AS keyword_score
        FROM vector_hits v
        FULL OUTER JOIN keyword_hits k ON v.id = k.id
      )
      SELECT * FROM combined
      ORDER BY (vector_score * ${MEMORY_HYBRID_VECTOR_WEIGHT} + keyword_score * ${MEMORY_HYBRID_KEYWORD_WEIGHT} + importance * 0.1) DESC
      LIMIT $6
      `,
      vector,
      agentId,
      userId,
      searchLimit,
      queryText,
      limit
    );

    return rows.map((row) => ({
      id: row.id,
      content: row.content,
      category: row.category,
      importance: Number(row.importance),
      isPinned: row.is_pinned,
      accessCount: Number(row.access_count),
      vectorScore: Number(row.vector_score),
      keywordScore: Number(row.keyword_score),
      combinedScore:
        Number(row.vector_score) * MEMORY_HYBRID_VECTOR_WEIGHT +
        Number(row.keyword_score) * MEMORY_HYBRID_KEYWORD_WEIGHT +
        Number(row.importance) * 0.1,
      lastAccessedAt: row.last_accessed_at,
      createdAt: row.created_at,
    }));
  },

  async findSimilarByEmbedding(
    agentId: string,
    userId: string,
    embedding: number[],
    threshold: number
  ): Promise<{ id: string; content: string; similarity: number } | null> {
    const vector = formatVectorForPg(embedding);

    const rows = await prisma.$queryRawUnsafe<
      Array<{ id: string; content: string; similarity: number }>
    >(
      `SELECT id, content, 1 - (embedding <=> $1::vector) AS similarity
       FROM memories
       WHERE agent_id = $2 AND user_id = $3 AND embedding IS NOT NULL
       ORDER BY embedding <=> $1::vector
       LIMIT 1`,
      vector,
      agentId,
      userId
    );

    const top = rows[0];
    if (!top || Number(top.similarity) < threshold) return null;

    return {
      id: top.id,
      content: top.content,
      similarity: Number(top.similarity),
    };
  },

  async recordAccess(ids: string[]) {
    if (ids.length === 0) return;

    await prisma.$executeRawUnsafe(
      `UPDATE memories
       SET access_count = access_count + 1, last_accessed_at = NOW(), updated_at = NOW()
       WHERE id = ANY($1::text[])`,
      ids
    );
  },

  async findWithoutEmbedding(agentId: string, userId: string, limit = 50) {
    const rows = await prisma.$queryRawUnsafe<Array<{ id: string; content: string }>>(
      `SELECT id, content FROM memories
       WHERE agent_id = $1 AND user_id = $2 AND embedding IS NULL
       LIMIT $3`,
      agentId,
      userId,
      limit
    );
    return rows;
  },
};
