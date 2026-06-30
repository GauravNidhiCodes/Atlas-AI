import { nanoid } from "nanoid";
import { logger } from "@/lib/logging/logger";
import { knowledgeDocumentRepository } from "@/repositories/knowledge-document.repository";
import { knowledgeChunkRepository } from "@/repositories/knowledge-chunk.repository";
import { extractTextFromFile } from "@/lib/knowledge/extractors";
import { chunkDocument } from "@/lib/knowledge/chunker";
import { generateEmbeddings } from "@/lib/knowledge/embeddings";
import { readStoredFile } from "@/lib/knowledge/storage";
import type { Prisma } from "@prisma/client";

const activeJobs = new Set<string>();

export const indexingService = {
  enqueue(documentId: string, agentId: string, userId: string) {
    if (activeJobs.has(documentId)) return;

    activeJobs.add(documentId);
    void this.processDocument(documentId, agentId, userId).finally(() => {
      activeJobs.delete(documentId);
    });
  },

  async processDocument(
    documentId: string,
    agentId: string,
    userId: string
  ): Promise<void> {
    const document = await knowledgeDocumentRepository.findById(
      documentId,
      agentId
    );
    if (!document) return;

    try {
      await knowledgeDocumentRepository.updateStatus(documentId, {
        status: "PROCESSING",
        progress: 5,
        errorMessage: null,
      });

      const buffer = await readStoredFile(document.filePath);
      const extracted = await extractTextFromFile(
        buffer,
        document.mimeType,
        document.originalName
      );

      if (!extracted.text.trim()) {
        throw new Error("No extractable text found in document");
      }

      await knowledgeDocumentRepository.updateStatus(documentId, {
        progress: 20,
        metadata: (extracted.metadata ?? {}) as Prisma.InputJsonValue,
      });

      const chunks = chunkDocument(extracted.text, {
        ...extracted.metadata,
        source: document.originalName,
      });

      if (chunks.length === 0) {
        throw new Error("Document produced no chunks after processing");
      }

      await knowledgeChunkRepository.deleteByDocument(documentId);

      const embeddings = await generateEmbeddings(chunks.map((c) => c.content));
      const total = chunks.length;

      for (let i = 0; i < chunks.length; i++) {
        const chunk = chunks[i];
        await knowledgeChunkRepository.insertWithEmbedding({
          id: nanoid(),
          agentId,
          documentId,
          chunkIndex: chunk.index,
          content: chunk.content,
          tokenCount: chunk.tokenCount,
          metadata: chunk.metadata,
          embedding: embeddings[i],
        });

        const progress = 20 + Math.round(((i + 1) / total) * 75);
        await knowledgeDocumentRepository.updateStatus(documentId, {
          progress,
          chunkCount: i + 1,
        });
      }

      await knowledgeDocumentRepository.updateStatus(documentId, {
        status: "INDEXED",
        progress: 100,
        chunkCount: total,
        indexedAt: new Date(),
        errorMessage: null,
      });

      logger.info("Knowledge document indexed", {
        documentId,
        agentId,
        userId,
        chunkCount: total,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Indexing failed";
      await knowledgeDocumentRepository.updateStatus(documentId, {
        status: "FAILED",
        errorMessage: message,
      });
      logger.error("Knowledge indexing failed", {
        documentId,
        agentId,
        error: message,
      });
    }
  },
};
